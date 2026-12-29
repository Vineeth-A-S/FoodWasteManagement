"""
Receipt & label OCR pipeline powered by Python + Tesseract OCR:
capture -> EXIF orientation -> upscale & grayscale -> crop -> contrast & sharpen
-> Tesseract OCR -> strict grocery allowlist filter -> parse item name, quantity,
and date of purchase -> draft.
"""
import io
import re
import shutil
from datetime import date
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

from apps.smart_fridge.services.shelf_life import match_grocery_item

SAMPLE_RECEIPTS = {
    "bengaluru_grocery": (
        "FRESH MART BENGALURU\n"
        f"DATE: {date.today().strftime('%Y-%m-%d')}\n"
        "1. Nandini Fresh Milk 1L        x2   Rs 108\n"
        "2. Organic Palak Spinach        x1   Rs 35\n"
        "3. Whole Wheat Sandwich Bread   x1   Rs 55\n"
        "4. Fresh Paneer 250g            x1   Rs 95\n"
        "5. Farm Tomatoes 1kg            x1   Rs 48\n"
    ),
    "faded_handwritten": (
        "LOCAL KIRANA & BAKERY\n"
        f"DT {date.today().strftime('%d/%m/%Y')}\n"
        "mlk 2 pkt\n"
        "idli batter 1\n"
        "banana bch 1\n"
        "pastry bx 2\n"
    ),
}

MONTH_MAP = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}

# Explicit non-item receipt metadata lines (extra guard on top of the grocery allowlist)
SKIP_WORDS = (
    "subtotal", "sub total", "sub-total", "grand total", "balance",
    "net amount", "amount due", "payable", "cgst", "sgst", "gstin", "fssai",
    "change due", "change:", "tender", "entry method", "chip insert",
    "card ending", "auth code", "terminal", "cashier", "member id",
    "customer:", "store #", "store:", "invoice", "receipt", "bill no", "bill #",
    "order no", "txn", "visa", "mastercard", "upi", "paytm", "gpay", "phonepe",
    "thank you", "thanks", "visit again", "welcome", "phone:", "tel:", "mob:",
    "avenue", "street", "blvd", "road", "suite", "address", "www.", "http",
)


def _configure_tesseract(pytesseract_mod) -> None:
    cmd = getattr(settings, "TESSERACT_CMD", "")
    if cmd:
        pytesseract_mod.pytesseract.tesseract_cmd = cmd


def is_tesseract_available() -> bool:
    """Return True if both pytesseract and the system tesseract binary are available."""
    try:
        import pytesseract  # type: ignore

        _configure_tesseract(pytesseract)
        binary = getattr(pytesseract.pytesseract, "tesseract_cmd", "tesseract")
        return bool(shutil.which(binary) or Path(binary).exists())
    except Exception:
        return False


def preprocess_receipt_image(uploaded_file) -> tuple[ContentFile, Image.Image, list[dict], dict]:
    """
    Apply EXIF orientation correction, grayscale conversion, upscaling for small images,
    border crop, autocontrast, contrast boost, and light sharpening via Pillow.
    Returns (preprocessed_png_ContentFile, ocr_ready_pil_image, pipeline_steps, image_stats).
    """
    steps = []
    img = Image.open(uploaded_file)
    orig_size = img.size

    # 1. Orientation correction
    img = ImageOps.exif_transpose(img)
    steps.append(
        {
            "step": "orientation_correction",
            "status": "completed",
            "detail": f"Straightened photo ({orig_size[0]}x{orig_size[1]} px)",
        }
    )

    # 2. Convert to grayscale & crop outer 3% border noise
    gray = img.convert("L")
    w, h = gray.size
    border_x = max(2, int(w * 0.03))
    border_y = max(2, int(h * 0.03))
    if w > 80 and h > 80:
        gray = gray.crop((border_x, border_y, w - border_x, h - border_y))
    steps.append(
        {
            "step": "crop",
            "status": "completed",
            "detail": f"Trimmed outer edges to {gray.size[0]}x{gray.size[1]} px",
        }
    )

    # 3. Upscale smaller receipt images so Tesseract recognizes small thermal fonts accurately
    if gray.size[0] < 1200:
        scale = min(3.0, 1400.0 / max(1, gray.size[0]))
        new_size = (int(gray.size[0] * scale), int(gray.size[1] * scale))
        gray = gray.resize(new_size, Image.Resampling.LANCZOS)
        steps.append(
            {
                "step": "upscale",
                "status": "completed",
                "detail": f"Enlarged text clarity to {new_size[0]}x{new_size[1]} px",
            }
        )

    # 4. Auto-contrast, contrast boost & sharpening for faded thermal receipts
    enhanced = ImageOps.autocontrast(gray, cutoff=1)
    enhanced = ImageEnhance.Contrast(enhanced).enhance(1.6)
    enhanced = enhanced.filter(ImageFilter.SHARPEN)
    steps.append(
        {
            "step": "contrast_enhancement",
            "status": "completed",
            "detail": "Brightened text and improved sharpness for reading",
        }
    )

    buf = io.BytesIO()
    enhanced.save(buf, format="PNG")
    buf.seek(0)
    filename = f"preprocessed_{Path(uploaded_file.name).stem}.png"
    stats = {
        "original_width": orig_size[0],
        "original_height": orig_size[1],
        "processed_width": enhanced.size[0],
        "processed_height": enhanced.size[1],
    }
    return ContentFile(buf.read(), name=filename), enhanced, steps, stats


def _run_tesseract(pil_image: Image.Image) -> tuple[str, float, str]:
    """
    Run Tesseract OCR on a preprocessed PIL image.
    Tries PSM 6 (uniform block of receipt text) first, then PSM 4 (single column) if sparse.
    """
    try:
        import pytesseract  # type: ignore

        _configure_tesseract(pytesseract)
    except ImportError:
        return "", 0.0, "pytesseract is not installed in the Python environment."

    try:
        best_text = ""
        best_conf = 0.0

        for psm in (6, 4):
            config = f"--oem 3 --psm {psm}"
            text = (pytesseract.image_to_string(pil_image, lang="eng", config=config) or "").strip()
            data = pytesseract.image_to_data(
                pil_image, lang="eng", config=config, output_type=pytesseract.Output.DICT
            )
            confs = [
                float(c)
                for c in data.get("conf", [])
                if str(c).strip() not in ("", "-1") and float(c) >= 0
            ]
            avg_conf = round((sum(confs) / len(confs)) / 100.0, 2) if confs else 0.0

            if len(text) > len(best_text):
                best_text = text
                best_conf = avg_conf
            if len(text.splitlines()) >= 3 and avg_conf >= 0.55:
                break

        return best_text, best_conf, ""
    except Exception as exc:
        return "", 0.0, str(exc)


def parse_purchase_date(text: str) -> tuple[date, float, bool]:
    """Parse date of purchase from receipt text across common formats."""
    # 1. ISO: 2026-12-25 or 2026/12/25
    m = re.search(r"\b(\d{4})[-/\.](\d{1,2})[-/\.](\d{1,2})\b", text)
    if m:
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        try:
            return date(y, mo, d), 0.95, True
        except ValueError:
            pass

    # 2. DD/MM/YYYY or MM/DD/YYYY
    m = re.search(r"\b(\d{1,2})[-/\.](\d{1,2})[-/\.](\d{4})\b", text)
    if m:
        a, b, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        for d, mo in ((a, b), (b, a)):
            try:
                return date(y, mo, d), 0.92, True
            except ValueError:
                continue

    # 3. DD/MM/YY or MM/DD/YY (assume 20xx)
    m = re.search(r"\b(\d{1,2})[-/](\d{1,2})[-/](\d{2})\b", text)
    if m:
        a, b, y2 = int(m.group(1)), int(m.group(2)), int(m.group(3))
        y = 2000 + y2
        for d, mo in ((a, b), (b, a)):
            try:
                return date(y, mo, d), 0.85, True
            except ValueError:
                continue

    # 4. DD MMM YYYY (e.g., 25 Dec 2026)
    m = re.search(
        r"\b(\d{1,2})[\s\-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-,\.]+(\d{4})\b",
        text,
        flags=re.I,
    )
    if m:
        d, mo_str, y = int(m.group(1)), m.group(2).lower()[:3], int(m.group(3))
        try:
            return date(y, MONTH_MAP[mo_str], d), 0.93, True
        except ValueError:
            pass

    # 5. MMM DD, YYYY (e.g., Nov 13, 2026)
    m = re.search(
        r"\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-]+(\d{1,2})[\s\-,\.]+(\d{4})\b",
        text,
        flags=re.I,
    )
    if m:
        mo_str, d, y = m.group(1).lower()[:3], int(m.group(2)), int(m.group(3))
        try:
            return date(y, MONTH_MAP[mo_str], d), 0.92, True
        except ValueError:
            pass

    return date.today(), 0.65, False


def _extract_quantity_and_clean_name(line: str) -> tuple[str, float, float]:
    """
    Extract purchase quantity from a receipt line while keeping pack sizes
    (e.g. '12oz', '52oz', '12ct', '250g', '1 gal', '1L') from being mistaken as qty.
    Returns (clean_name, quantity, qty_confidence).
    """
    # Strip leading list numbering like "1. " or "02) "
    cleaned = re.sub(r"^\d{1,2}[\.\)]\s+", "", line).strip()

    # Strip trailing prices like "Rs 108", "INR 55.00", "₹95", "$4.50", or standalone "108.00"
    cleaned = re.sub(r"(?:rs\.?|inr|₹|\$|usd|eur|€|£)\s*\d+(?:[.,]\d+)?", "", cleaned, flags=re.I).strip()
    cleaned = re.sub(r"\s+\d{1,5}\.\d{2}\s*$", "", cleaned).strip()

    qty = 1.0
    qty_conf = 0.85

    # Explicit purchase quantity markers take priority: "x2", "* 3", "2x", "QTY: 2"
    m = re.search(r"\bqty\s*[:\-]?\s*(\d+(?:\.\d+)?)\b", cleaned, flags=re.I)
    if not m:
        m = re.search(r"(?:^|\s)(?:x|\*)\s*(\d+(?:\.\d+)?)\b", cleaned, flags=re.I)
    if not m:
        m = re.search(r"\b(\d+(?:\.\d+)?)\s*x(?:\s|$)", cleaned, flags=re.I)
    if not m:
        # Indian shorthand multi-pack counts like "2 pkt", "2 bx", "1 bch"
        m = re.search(
            r"\b(\d+(?:\.\d+)?)\s*(?:pkt|pkts|pack|packs|bx|box|boxes|bch|bunch|bunches|pcs|pc|units?|loaves?|trays?)\b",
            cleaned,
            flags=re.I,
        )
    if m:
        parsed_qty = float(m.group(1))
        if 0.05 <= parsed_qty <= 100.0:
            qty = parsed_qty
            cleaned = (cleaned[: m.start()] + " " + cleaned[m.end() :]).strip()
            qty_conf = 0.92

    # Strip common package-size descriptors (do NOT confuse 52oz / 12ct / 250g with qty!)
    cleaned = re.sub(
        r"\b\d+(?:\.\d+)?\s*(?:oz|fl\.?\s*oz|lb|lbs|gal|gallon|qt|pt|ml|ltr|l|kg|g|gm|gms|ct|count)\b",
        " ",
        cleaned,
        flags=re.I,
    )
    # Also fix common OCR confusion where '12oz' is read as '120z'
    cleaned = re.sub(r"\b\d{1,3}0z\b", " ", cleaned, flags=re.I)
    # Fix OCR confusion 'l2ct' -> strip
    cleaned = re.sub(r"\b[lI|]\d+ct\b", " ", cleaned, flags=re.I)

    # Clean punctuation & duplicate spaces
    cleaned = re.sub(r"[\|\[\]\{\}_]+", " ", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip(" .:-,*#")
    return cleaned, qty, qty_conf


def parse_receipt_text_to_items(
    raw_text: str, ocr_word_conf: float = 0.0
) -> tuple[list[dict], float, date, bool, int]:
    """
    Strictly extract ONLY items that exist in the grocery catalog (`match_grocery_item`).
    Non-grocery lines (store headers, addresses, customer names, member IDs, payment info,
    totals, etc.) are filtered out and counted in `skipped_count`.
    Returns (items_list, overall_confidence, purchase_date, date_found, skipped_count).
    """
    purchase_dt, date_conf, date_found = parse_purchase_date(raw_text)
    items = []
    skipped_count = 0

    for raw_line in raw_text.splitlines():
        line = raw_line.strip()
        if len(line) < 3:
            continue
        lower = line.lower()

        if not re.search(r"[a-zA-Z]{2,}", line):
            continue
        if any(sw in lower for sw in SKIP_WORDS):
            skipped_count += 1
            continue
        if re.fullmatch(r"[\d\s/\-\.:+]+", line):
            skipped_count += 1
            continue

        name_candidate, qty, qty_conf = _extract_quantity_and_clean_name(line)
        if len(name_candidate) < 2 or not re.search(r"[a-zA-Z]{2,}", name_candidate):
            skipped_count += 1
            continue

        # STRICT ALLOWLIST: only keep items that match the grocery list!
        matched = match_grocery_item(name_candidate)
        if matched is None:
            skipped_count += 1
            continue

        base_name_conf = 0.93
        if ocr_word_conf > 0:
            name_conf = round((base_name_conf * 0.6) + (ocr_word_conf * 0.4), 2)
        else:
            name_conf = base_name_conf

        item_conf = round((name_conf * 0.5 + qty_conf * 0.25 + date_conf * 0.25), 2)

        items.append(
            {
                "raw_name": line,
                "name": matched["normalized_name"],
                "matched_grocery": matched["matched_rule"],
                "is_grocery": True,
                "category": matched["category"],
                "quantity": qty,
                "unit": matched["default_unit"],
                "weight_kg": matched["default_weight_kg"],
                "storage_location": matched["storage_location"],
                "shelf_life_days": matched["shelf_life_days"],
                "purchase_date": purchase_dt.isoformat(),
                "is_sealed": True,
                "name_confidence": name_conf,
                "quantity_confidence": qty_conf,
                "date_confidence": date_conf,
                "confidence": item_conf,
                "needs_review": item_conf < 0.78,
            }
        )

    if not items:
        return [], 0.40, purchase_dt, date_found, skipped_count

    avg_conf = round(sum(i["confidence"] for i in items) / len(items), 2)
    return items, avg_conf, purchase_dt, date_found, skipped_count


def run_ocr_pipeline(
    uploaded_file=None,
    raw_text: str = "",
    sample_key: str = "",
) -> dict:
    """Execute full Tesseract OCR pipeline and filter strictly to grocery items."""
    steps = []
    preprocessed_file = None
    ocr_engine = "text_input"
    ocr_word_conf = 0.0

    if uploaded_file is not None:
        steps.append(
            {
                "step": "capture",
                "status": "completed",
                "detail": f"Received receipt image '{uploaded_file.name}'",
            }
        )
        preprocessed_file, ocr_pil_image, img_steps, _ = preprocess_receipt_image(uploaded_file)
        steps.extend(img_steps)

        tesseract_text, ocr_word_conf, tess_err = _run_tesseract(ocr_pil_image)

        if raw_text and raw_text.strip():
            ocr_engine = "text_input"
            steps.append(
                {
                    "step": "ocr_extraction",
                    "status": "completed",
                    "detail": "Used receipt text provided with image",
                }
            )
        elif not tess_err:
            raw_text = tesseract_text
            ocr_engine = "tesseract"
            steps.append(
                {
                    "step": "ocr_extraction",
                    "status": "completed" if raw_text else "warning",
                    "detail": (
                        f"Read text with Tesseract OCR (word confidence {round(ocr_word_conf * 100)}%)"
                        if raw_text
                        else "Tesseract OCR ran, but no readable text was detected in the photo."
                    ),
                }
            )
        else:
            ocr_engine = "fallback"
            raw_text = ""
            steps.append(
                {
                    "step": "ocr_extraction",
                    "status": "warning",
                    "detail": f"Tesseract OCR unavailable ({tess_err}). Please type or paste items manually.",
                }
            )
    else:
        steps.append(
            {
                "step": "capture",
                "status": "completed",
                "detail": "Received receipt text / sample input",
            }
        )
        if sample_key and sample_key in SAMPLE_RECEIPTS:
            raw_text = SAMPLE_RECEIPTS[sample_key]
            ocr_engine = "sample"
        else:
            ocr_engine = "text_input"

    items, overall_conf, purchase_dt, date_found, skipped_count = parse_receipt_text_to_items(
        raw_text, ocr_word_conf=ocr_word_conf
    )
    steps.append(
        {
            "step": "date_detection",
            "status": "completed" if date_found else "pending_user",
            "detail": (
                f"Detected purchase date {purchase_dt.isoformat()}"
                if date_found
                else f"No date found on receipt; defaulted to today ({purchase_dt.isoformat()}) — please verify."
            ),
        }
    )
    steps.append(
        {
            "step": "grocery_filter",
            "status": "completed",
            "detail": (
                f"Matched {len(items)} grocery item(s) and filtered out {skipped_count} non-grocery line(s)."
            ),
        }
    )
    needs_review = (
        not items
        or not date_found
        or overall_conf < 0.78
        or any(i.get("needs_review") for i in items)
    )
    steps.append(
        {
            "step": "human_confirmation",
            "status": "pending_user",
            "detail": (
                "No recognized grocery items found — try a clearer photo or add items manually."
                if not items
                else "Please review highlighted fields before saving to your fridge."
                if needs_review
                else "Ready to review and add to your fridge."
            ),
        }
    )

    return {
        "preprocessed_file": preprocessed_file,
        "preprocessing_steps": steps,
        "raw_text": raw_text,
        "extracted_items": items,
        "skipped_count": skipped_count,
        "purchase_date": purchase_dt,
        "ocr_engine": ocr_engine,
        "confidence_score": overall_conf,
        "needs_review": needs_review,
    }
