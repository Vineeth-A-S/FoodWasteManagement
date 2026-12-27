import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../providers/smart_fridge_provider.dart';
import '../../providers/ui_provider.dart';
import '../../services/api_client.dart';
import '../../widgets/message_banner.dart';
import '../../widgets/status_badge.dart';

/// Launches the rear camera first so the user can snap a receipt immediately,
/// uploads the captured photo to the Django Tesseract OCR endpoint, and opens
/// the review sheet with extracted item names, quantities, and purchase date.
///
/// If the user cancels the camera or camera access fails (e.g. emulator without
/// a camera), falls back gracefully to the sheet with Gallery, Sample, and Paste options.
Future<void> startCameraReceiptScan(BuildContext context) async {
  final picker = ImagePicker();
  final fridge = context.read<SmartFridgeProvider>();
  fridge.clearActiveDraft();
  fridge.clearMessages();

  File? capturedFile;
  String? cameraNotice;

  try {
    final picked = await picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 90,
      preferredCameraDevice: CameraDevice.rear,
    );
    if (picked != null) {
      capturedFile = File(picked.path);
    }
  } catch (e) {
    cameraNotice =
        'Camera unavailable ($e). You can pick a photo from Gallery or paste your list below.';
  }

  if (!context.mounted) return;

  if (capturedFile != null) {
    // Fire off OCR upload right away while the sheet opens showing reading progress.
    fridge.scanReceiptOcr(
      imageFile: capturedFile,
      source: 'receipt_upload',
    );
  }

  await showReceiptScannerSheet(
    context,
    initialImage: capturedFile,
    initialNotice: cameraNotice,
  );
}

Future<void> showReceiptScannerSheet(
  BuildContext context, {
  File? initialImage,
  String? initialNotice,
}) async {
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) => _ReceiptScannerSheet(
      initialImage: initialImage,
      initialNotice: initialNotice,
    ),
  );
}

class _ReceiptScannerSheet extends StatefulWidget {
  final File? initialImage;
  final String? initialNotice;

  const _ReceiptScannerSheet({
    this.initialImage,
    this.initialNotice,
  });

  @override
  State<_ReceiptScannerSheet> createState() => _ReceiptScannerSheetState();
}

class _ReceiptScannerSheetState extends State<_ReceiptScannerSheet> {
  final _picker = ImagePicker();
  final _rawTextCtrl = TextEditingController();
  File? _imageFile;
  String? _cameraNotice;
  List<Map<String, dynamic>> _editableItems = [];
  int? _syncedDraftId;

  @override
  void initState() {
    super.initState();
    _imageFile = widget.initialImage;
    _cameraNotice = widget.initialNotice;
  }

  @override
  void dispose() {
    _rawTextCtrl.dispose();
    super.dispose();
  }

  Future<void> _captureAndScan({required ImageSource source}) async {
    final fridge = context.read<SmartFridgeProvider>();
    try {
      final picked = await _picker.pickImage(
        source: source,
        imageQuality: 90,
        preferredCameraDevice: CameraDevice.rear,
      );
      if (picked == null || !mounted) return;
      final file = File(picked.path);
      setState(() {
        _imageFile = file;
        _cameraNotice = null;
        _syncedDraftId = null;
        _editableItems = [];
      });
      fridge.clearActiveDraft();
      await fridge.scanReceiptOcr(
        imageFile: file,
        source: 'receipt_upload',
      );
    } catch (e) {
      if (mounted) {
        setState(() {
          _cameraNotice = 'Could not open ${source == ImageSource.camera ? "camera" : "gallery"}: $e';
        });
      }
    }
  }

  void _updateField(int idx, String key, dynamic value) {
    setState(() {
      _editableItems[idx] = {
        ..._editableItems[idx],
        key: value,
        'needs_review': false,
      };
    });
  }

  void _addBlankRow(String? defaultDate) {
    setState(() {
      _editableItems.add({
        'raw_name': 'Added by you',
        'name': '',
        'quantity': 1,
        'storage_location': 'fridge',
        'shelf_life_days': 5,
        'purchase_date':
            defaultDate ?? DateFormat('yyyy-MM-dd').format(DateTime.now()),
        'needs_review': false,
      });
    });
  }

  Future<void> _pickPurchaseDate(int idx, String currentStr) async {
    final initial = DateTime.tryParse(currentStr) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime.now().subtract(const Duration(days: 90)),
      lastDate: DateTime.now().add(const Duration(days: 1)),
    );
    if (picked != null) {
      _updateField(idx, 'purchase_date', DateFormat('yyyy-MM-dd').format(picked));
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final fridge = context.watch<SmartFridgeProvider>();
    final ui = context.watch<UiProvider>();
    final draft = fridge.activeDraft;

    if (draft != null && _syncedDraftId != draft.id) {
      _syncedDraftId = draft.id;
      final fallbackDate =
          draft.purchaseDate ?? DateFormat('yyyy-MM-dd').format(DateTime.now());
      _editableItems = draft.extractedItems
          .map((e) => {
                ...Map<String, dynamic>.from(e),
                'purchase_date':
                    (e['purchase_date'] ?? fallbackDate).toString(),
              })
          .toList();
    }

    final validItems = _editableItems
        .where((it) => (it['name'] ?? '').toString().trim().isNotEmpty)
        .toList();

    return FractionallySizedBox(
      heightFactor: 0.92,
      child: Padding(
        padding:
            EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
        child: Container(
          decoration: BoxDecoration(
            color: p.surface,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
            border: Border.all(color: p.border),
          ),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 14, 10, 8),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        'Scan a Grocery Receipt',
                        style: AppTheme.displayFont(size: 19, color: p.text),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close),
                      onPressed: () {
                        fridge.clearActiveDraft();
                        Navigator.of(context).pop();
                      },
                    ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    if (fridge.error != null)
                      MessageBanner(
                        type: BannerType.error,
                        onDismiss: fridge.clearMessages,
                        child: Text(fridge.error!),
                      ),
                    if (_cameraNotice != null)
                      MessageBanner(
                        type: BannerType.warn,
                        onDismiss: () => setState(() => _cameraNotice = null),
                        child: Text(_cameraNotice!),
                      ),
                    if (fridge.scanning && draft == null) ...[
                      HarvestCard(
                        flat: true,
                        backgroundColor: p.surfaceAlt,
                        padding: const EdgeInsets.symmetric(
                            horizontal: 20, vertical: 28),
                        child: Column(
                          children: [
                            if (_imageFile != null && !ui.lowBandwidth) ...[
                              ClipRRect(
                                borderRadius: BorderRadius.circular(10),
                                child: Image.file(
                                  _imageFile!,
                                  height: 180,
                                  width: double.infinity,
                                  fit: BoxFit.contain,
                                ),
                              ),
                              const SizedBox(height: 16),
                            ],
                            CircularProgressIndicator(color: p.primary),
                            const SizedBox(height: 14),
                            Text(
                              'Reading your receipt...',
                              style:
                                  AppTheme.displayFont(size: 17, color: p.text),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'Extracting item names, quantities, and purchase date.',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                color: p.textMuted,
                                fontSize: 13,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ] else if (draft == null) ...[
                      Text(
                        'Take a photo of your grocery receipt to automatically read item names, quantities, and purchase date.',
                        style: TextStyle(color: p.textMuted, fontSize: 13),
                      ),
                      const SizedBox(height: 14),
                      SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                          onPressed: fridge.scanning
                              ? null
                              : () => _captureAndScan(
                                    source: ImageSource.camera,
                                  ),
                          style: FilledButton.styleFrom(
                            backgroundColor: p.primary,
                            minimumSize: const Size(0, 50),
                          ),
                          icon: const Icon(Icons.camera_alt, size: 20),
                          label: const Text('Take Receipt Photo'),
                        ),
                      ),
                      const SizedBox(height: 10),
                      SizedBox(
                        width: double.infinity,
                        child: OutlinedButton.icon(
                          onPressed: fridge.scanning
                              ? null
                              : () => _captureAndScan(
                                    source: ImageSource.gallery,
                                  ),
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 44),
                          ),
                          icon: const Icon(Icons.photo_library_outlined,
                              size: 18),
                          label: const Text('Choose Photo from Gallery'),
                        ),
                      ),
                      const SizedBox(height: 12),
                      HarvestCard(
                        flat: true,
                        backgroundColor: p.surfaceAlt,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Try a Sample Receipt',
                                style: TextStyle(fontWeight: FontWeight.w700)),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                FilledButton(
                                  onPressed: fridge.scanning
                                      ? null
                                      : () => fridge.scanReceiptOcr(
                                            sampleKey: 'bengaluru_grocery',
                                            source: 'text_paste',
                                          ),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: p.primary,
                                    minimumSize: const Size(0, 38),
                                  ),
                                  child: const Text('Clear Grocery Bill',
                                      style: TextStyle(fontSize: 12.5)),
                                ),
                                OutlinedButton(
                                  onPressed: fridge.scanning
                                      ? null
                                      : () => fridge.scanReceiptOcr(
                                            sampleKey: 'faded_handwritten',
                                            source: 'text_paste',
                                          ),
                                  style: OutlinedButton.styleFrom(
                                    minimumSize: const Size(0, 38),
                                  ),
                                  child: const Text('Blurry / Short-hand Note',
                                      style: TextStyle(fontSize: 12.5)),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _rawTextCtrl,
                        maxLines: 4,
                        decoration: InputDecoration(
                          labelText: 'Or Paste Your Shopping List',
                          hintText: fridge.reference
                                  ?.sampleReceipts['bengaluru_grocery'] ??
                              'DATE: 2026-12-24\nNandini Milk 1L x2\nSpinach 1 bunch\nSandwich Bread x1',
                        ),
                      ),
                      const SizedBox(height: 12),
                      SizedBox(
                        width: double.infinity,
                        child: OutlinedButton.icon(
                          onPressed: fridge.scanning
                              ? null
                              : () async {
                                  final txt = _rawTextCtrl.text.trim();
                                  if (txt.isEmpty) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                        content: Text(
                                            'Paste a shopping list or tap Take Receipt Photo.'),
                                      ),
                                    );
                                    return;
                                  }
                                  await fridge.scanReceiptOcr(
                                    rawText: txt,
                                    source: 'text_paste',
                                  );
                                },
                          icon: const Icon(Icons.upload_file, size: 18),
                          label: const Text('Read Pasted List'),
                        ),
                      ),
                    ] else ...[
                      MessageBanner(
                        type: (_editableItems.isEmpty ||
                                draft.status == 'needs_review')
                            ? BannerType.warn
                            : BannerType.info,
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(
                              (_editableItems.isEmpty ||
                                      draft.status == 'needs_review')
                                  ? Icons.warning_amber_rounded
                                  : Icons.check_circle_outline,
                              size: 18,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    _editableItems.isEmpty
                                        ? 'No items were read from that photo. Retake in brighter light or add items below.'
                                        : draft.status == 'needs_review'
                                            ? 'Some details need a quick look. Please check highlighted items and the purchase date below.'
                                            : 'We found ${_editableItems.length} items! Bought date: ${draft.purchaseDate ?? "Today"}.',
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w600),
                                  ),
                                  if (draft.ocrEngine == 'tesseract') ...[
                                    const SizedBox(height: 4),
                                    const StatusBadge(
                                        value: 'active',
                                        label: 'Read from photo'),
                                  ],
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (draft.preprocessedImage != null &&
                          draft.preprocessedImage!.isNotEmpty &&
                          !ui.lowBandwidth) ...[
                        HarvestCard(
                          flat: true,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  const Text('Enhanced Receipt Photo',
                                      style: TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 13)),
                                  TextButton.icon(
                                    onPressed: () => _captureAndScan(
                                      source: ImageSource.camera,
                                    ),
                                    icon:
                                        const Icon(Icons.camera_alt, size: 15),
                                    label: const Text('Retake',
                                        style: TextStyle(fontSize: 12)),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              ClipRRect(
                                borderRadius: BorderRadius.circular(8),
                                child: Image.network(
                                  ApiClient.resolveMediaUrl(
                                      draft.preprocessedImage!),
                                  height: 140,
                                  width: double.infinity,
                                  fit: BoxFit.contain,
                                  errorBuilder: (_, __, ___) => Text(
                                    'Preview image unavailable.',
                                    style: TextStyle(color: p.textMuted),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Check & Edit Your Items',
                              style: AppTheme.displayFont(
                                  size: 16.5, color: p.text)),
                          TextButton.icon(
                            onPressed: () => _addBlankRow(draft.purchaseDate),
                            icon: const Icon(Icons.add, size: 16),
                            label: const Text('Add Item'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      ...List.generate(_editableItems.length, (idx) {
                        final it = _editableItems[idx];
                        final needsReview = it['needs_review'] == true;
                        final pDate = (it['purchase_date'] ??
                                draft.purchaseDate ??
                                DateFormat('yyyy-MM-dd').format(DateTime.now()))
                            .toString();
                        return Container(
                          key: ValueKey('ocr-row-$idx-${it['raw_name']}'),
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: needsReview
                                ? const Color(0xFFFFF8E1)
                                : p.surfaceAlt,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: needsReview
                                  ? const Color(0xFFE09F1F)
                                  : p.border,
                              width: needsReview ? 2 : 1,
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Flexible(
                                    child: Text(
                                      'Read from bill: ${it['raw_name'] ?? ''}',
                                      style: AppTheme.monoFont(
                                          size: 11, color: p.textMuted),
                                    ),
                                  ),
                                  Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      StatusBadge(
                                        value: needsReview
                                            ? 'yellow_tag'
                                            : 'active',
                                        label: needsReview
                                            ? 'Please check'
                                            : 'Looks good',
                                      ),
                                      IconButton(
                                        tooltip: 'Remove item',
                                        icon: Icon(Icons.delete_outline,
                                            size: 18, color: p.urgent),
                                        onPressed: () => setState(
                                            () => _editableItems.removeAt(idx)),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              TextFormField(
                                initialValue: (it['name'] ?? '').toString(),
                                decoration: const InputDecoration(
                                    labelText: 'Item name'),
                                onChanged: (v) => _updateField(idx, 'name', v),
                              ),
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  Expanded(
                                    child: TextFormField(
                                      initialValue:
                                          (it['quantity'] ?? 1).toString(),
                                      keyboardType:
                                          const TextInputType.numberWithOptions(
                                              decimal: true),
                                      decoration:
                                          const InputDecoration(labelText: 'Qty'),
                                      onChanged: (v) => _updateField(
                                        idx,
                                        'quantity',
                                        double.tryParse(v) ?? 1,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: DropdownButtonFormField<String>(
                                      value: (it['storage_location'] ?? 'fridge')
                                          .toString(),
                                      decoration: const InputDecoration(
                                          labelText: 'Storage'),
                                      items: const [
                                        DropdownMenuItem(
                                            value: 'fridge',
                                            child: Text('Fridge')),
                                        DropdownMenuItem(
                                            value: 'freezer',
                                            child: Text('Freezer')),
                                        DropdownMenuItem(
                                            value: 'pantry',
                                            child: Text('Pantry')),
                                      ],
                                      onChanged: (v) => _updateField(idx,
                                          'storage_location', v ?? 'fridge'),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              InkWell(
                                onTap: () => _pickPurchaseDate(idx, pDate),
                                child: InputDecorator(
                                  decoration: const InputDecoration(
                                    labelText: 'Date Bought',
                                    suffixIcon:
                                        Icon(Icons.calendar_today, size: 16),
                                  ),
                                  child: Text(pDate,
                                      style: const TextStyle(fontSize: 13)),
                                ),
                              ),
                            ],
                          ),
                        );
                      }),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () {
                                fridge.clearActiveDraft();
                                Navigator.of(context).pop();
                              },
                              child: const Text('Cancel'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            flex: 2,
                            child: FilledButton.icon(
                              onPressed: validItems.isEmpty
                                  ? null
                                  : () async {
                                      final ok = await fridge.confirmOcrDraft(
                                        draftId: draft.id,
                                        items: validItems,
                                      );
                                      if (ok && mounted) {
                                        await Future.wait([
                                          fridge.fetchAlerts(),
                                          fridge.fetchNotifications(),
                                        ]);
                                        Navigator.of(context).pop();
                                      }
                                    },
                              style: FilledButton.styleFrom(
                                  backgroundColor: p.primary),
                              icon: const Icon(Icons.check_circle_outline,
                                  size: 16),
                              label: Text('Add ${validItems.length} Items'),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
