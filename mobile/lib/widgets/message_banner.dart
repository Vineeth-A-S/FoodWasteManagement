import 'package:flutter/material.dart';

import '../config/app_theme.dart';

enum BannerType { info, success, error, warn }

/// Mirrors `.banner`, `.banner-info`, `.banner-success`, `.banner-error`, `.banner-warn`.
class MessageBanner extends StatelessWidget {
  final BannerType type;
  final Widget child;
  final VoidCallback? onDismiss;

  const MessageBanner({
    super.key,
    required this.type,
    required this.child,
    this.onDismiss,
  });

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    Color bg;
    Color border;
    Color fg;

    switch (type) {
      case BannerType.info:
        bg = p.infoSoft;
        border = p.infoBorder;
        fg = const Color(0xFF163A66);
        break;
      case BannerType.success:
        bg = p.successSoft;
        border = p.successBorder;
        fg = p.primary;
        break;
      case BannerType.error:
        bg = p.urgentSoft;
        border = p.urgentBorder;
        fg = const Color(0xFF8C2713);
        break;
      case BannerType.warn:
        bg = const Color(0xFFFFF7DC);
        border = p.yellowTagBorder;
        fg = const Color(0xFF5C4200);
        break;
    }

    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: border),
      ),
      child: DefaultTextStyle(
        style: TextStyle(color: fg, fontSize: 13.5, height: 1.35),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Expanded(child: child),
            if (onDismiss != null) ...[
              const SizedBox(width: 8),
              TextButton(
                onPressed: onDismiss,
                style: TextButton.styleFrom(
                  foregroundColor: fg,
                  backgroundColor: p.surface,
                  side: BorderSide(color: border),
                  minimumSize: const Size(0, 34),
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                child: const Text('Dismiss', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
