import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../config/app_theme.dart';
import '../../models/smart_fridge_models.dart';
import '../../utils/labels.dart';
import '../../widgets/status_badge.dart';

class FridgeItemCard extends StatelessWidget {
  final FridgeItemModel item;
  final Future<void> Function(
      int itemId, String actionType, Map<String, dynamic> payload) onAction;

  const FridgeItemCard({
    super.key,
    required this.item,
    required this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final isMonitoring = item.status == 'monitoring';
    final reminderDt = DateTime.tryParse(item.estimatedReminderDate)?.toLocal();
    final reminderLabel = reminderDt != null
        ? DateFormat('dd MMM yyyy').format(reminderDt)
        : item.estimatedReminderDate;
    final days = item.daysInFridge;
    final daysText = days == 0
        ? 'Added today'
        : days == 1
            ? '1 day'
            : '$days days';

    return HarvestCard(
      leftAccentColor: (item.overTwoDays || item.alertActive) ? p.urgent : null,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 6,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              StatusBadge(value: item.status),
              StatusBadge(
                value: 'muted',
                label: FriendlyLabels.storage(item.storageLocation),
                variantOverride: BadgeVariant.muted,
              ),
              if (item.isSealed)
                const StatusBadge(value: 'active', label: 'Unopened'),
              if (item.overTwoDays)
                StatusBadge(
                  value: 'expired',
                  label: 'In fridge $days days',
                  icon: Icons.notifications_active,
                )
              else if (item.alertActive)
                const StatusBadge(
                  value: 'expired',
                  label: 'Use Soon',
                  icon: Icons.notifications_active,
                ),
            ],
          ),
          const SizedBox(height: 10),
          Text(item.name, style: AppTheme.displayFont(size: 16.5, color: p.text)),
          const SizedBox(height: 3),
          Text(
            'Qty: ${item.quantity} ${item.unit} (${item.weightKg} kg) · Bought ${item.purchaseDate}',
            style: AppTheme.monoFont(size: 11.5, color: p.textMuted),
          ),
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: (item.overTwoDays || item.alertActive)
                  ? p.urgentSoft
                  : p.surfaceAlt,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text.rich(
                  TextSpan(
                    style: const TextStyle(fontSize: 12.5),
                    children: [
                      const TextSpan(
                          text: 'In fridge: ',
                          style: TextStyle(fontWeight: FontWeight.w700)),
                      TextSpan(
                        text: daysText,
                        style: AppTheme.monoFont(size: 11.5, color: p.text),
                      ),
                      const TextSpan(
                          text: ' · Use by reminder: ',
                          style: TextStyle(fontWeight: FontWeight.w700)),
                      TextSpan(text: reminderLabel),
                    ],
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  item.overTwoDays
                      ? 'Been here more than 2 days — please use soon or share free if unopened.'
                      : 'Always check smell, look, and packaging before eating or sharing.',
                  style: TextStyle(color: p.textMuted, fontSize: 11.5),
                ),
              ],
            ),
          ),
          if (isMonitoring) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                FilledButton.icon(
                  onPressed: () => onAction(item.id, 'consume', const {}),
                  style: FilledButton.styleFrom(
                    backgroundColor: p.primary,
                    minimumSize: const Size(0, 36),
                  ),
                  icon: const Icon(Icons.check, size: 15),
                  label: const Text('Ate It', style: TextStyle(fontSize: 12)),
                ),
                OutlinedButton.icon(
                  onPressed: () =>
                      onAction(item.id, 'continue-monitoring', const {}),
                  style: OutlinedButton.styleFrom(minimumSize: const Size(0, 36)),
                  icon: const Icon(Icons.visibility_outlined, size: 15),
                  label: const Text('Keep Tracking',
                      style: TextStyle(fontSize: 12)),
                ),
                FilledButton.icon(
                  onPressed: () => onAction(item.id, 'offer-donation', {
                    'confirm_sealed_or_safe': true,
                    'storage_notes':
                        'Stored in ${FriendlyLabels.storage(item.storageLocation).toLowerCase()}; still unopened.',
                  }),
                  style: FilledButton.styleFrom(
                    backgroundColor: p.yellowTag,
                    foregroundColor: p.yellowTagInk,
                    minimumSize: const Size(0, 36),
                  ),
                  icon: const Icon(Icons.card_giftcard, size: 15),
                  label:
                      const Text('Share Free', style: TextStyle(fontSize: 12)),
                ),
                OutlinedButton.icon(
                  onPressed: () => onAction(item.id, 'discard', {
                    'reason': 'No longer fresh.',
                  }),
                  style: OutlinedButton.styleFrom(
                    backgroundColor: p.urgentSoft,
                    foregroundColor: p.urgent,
                    side: BorderSide(color: p.urgentBorder),
                    minimumSize: const Size(0, 36),
                  ),
                  icon: const Icon(Icons.delete_outline, size: 15),
                  label: const Text('Toss It', style: TextStyle(fontSize: 12)),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
