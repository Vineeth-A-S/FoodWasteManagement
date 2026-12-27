import 'package:flutter/material.dart';

import '../config/app_theme.dart';
import '../utils/labels.dart';

enum BadgeVariant { green, yellow, urgent, info, muted }

/// Mirrors web/src/components/common/StatusBadge.jsx.
class StatusBadge extends StatelessWidget {
  final String value;
  final String? label;
  final IconData? icon;
  final bool mono;
  final BadgeVariant? variantOverride;

  const StatusBadge({
    super.key,
    required this.value,
    this.label,
    this.icon,
    this.mono = false,
    this.variantOverride,
  });

  static BadgeVariant variantFor(String value) {
    switch (value) {
      case 'active':
      case 'edible':
      case 'collected':
      case 'consumed':
      case 'marketplace':
      case 'accepted':
        return BadgeVariant.green;
      case 'reserved':
      case 'donated':
      case 'yellow_tag':
        return BadgeVariant.yellow;
      case 'paused':
      case 'expired':
      case 'damaged':
      case 'discarded':
      case 'failed':
        return BadgeVariant.urgent;
      case 'confirmed':
      case 'monitoring':
      case 'household_surplus':
      case 'delayed':
        return BadgeVariant.info;
      default:
        return BadgeVariant.muted;
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final variant = variantOverride ?? variantFor(value);

    Color bg;
    Color fg;
    Color? border;

    switch (variant) {
      case BadgeVariant.green:
        bg = p.successSoft;
        fg = p.success;
        break;
      case BadgeVariant.yellow:
        bg = p.yellowTagSoft;
        fg = p.yellowTagInk;
        border = p.yellowTagBorder;
        break;
      case BadgeVariant.urgent:
        bg = p.urgentSoft;
        fg = p.urgent;
        break;
      case BadgeVariant.info:
        bg = p.infoSoft;
        fg = p.info;
        break;
      case BadgeVariant.muted:
        bg = p.surfaceAlt;
        fg = p.textMuted;
        break;
    }

    final text = label ?? FriendlyLabels.status(value);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3.5),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: border != null ? Border.all(color: border) : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: fg),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: mono
                  ? AppTheme.monoFont(size: 11, color: fg)
                  : TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: fg,
                      letterSpacing: 0.1,
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
