import 'package:flutter/material.dart';

import '../../config/app_theme.dart';
import '../../models/listing_model.dart';
import '../../widgets/message_banner.dart';

/// Mirrors web/src/features/marketplace/ReservationModal.jsx.
Future<void> showReservationModal({
  required BuildContext context,
  required SurplusListingModel listing,
  required String? userRole,
  required Future<void> Function(double quantity, String claimRoute) onConfirm,
}) async {
  final defaultRoute = (listing.route == 'donation' ||
          (userRole == 'ngo' && listing.donationEligible))
      ? 'donation'
      : 'sale';

  String claimRoute = defaultRoute;
  final qtyCtrl = TextEditingController(text: '1');
  final formKey = GlobalKey<FormState>();
  bool submitting = false;

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) {
      final p = HarvestPalette.of(ctx);
      return StatefulBuilder(
        builder: (ctx, setState) {
          return Padding(
            padding: EdgeInsets.only(
              bottom: MediaQuery.of(ctx).viewInsets.bottom,
            ),
            child: Container(
              decoration: BoxDecoration(
                color: p.surface,
                borderRadius:
                    const BorderRadius.vertical(top: Radius.circular(20)),
                border: Border.all(color: p.border),
              ),
              padding: const EdgeInsets.all(20),
              child: Form(
                key: formKey,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Reserve for Pickup',
                          style: AppTheme.displayFont(size: 19, color: p.text),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${listing.title} — ${listing.donorName}',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Once you reserve, we\'ll show you the exact pickup address and a short pickup code to share when you arrive.',
                      style: TextStyle(color: p.textMuted, fontSize: 13),
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: qtyCtrl,
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      decoration: InputDecoration(
                        labelText:
                            'Quantity (${listing.unit}, max ${listing.remainingQuantity})',
                      ),
                      validator: (v) {
                        final n = double.tryParse(v ?? '');
                        if (n == null || n <= 0) {
                          return 'Enter a quantity greater than 0';
                        }
                        if (n > listing.remainingQuantity) {
                          return 'Exceeds remaining (${listing.remainingQuantity})';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      value: claimRoute,
                      decoration: const InputDecoration(
                          labelText: 'How to Get It'),
                      items: [
                        if (listing.route != 'donation')
                          DropdownMenuItem(
                            value: 'sale',
                            child: Text(
                              'Discounted (₹${listing.salePrice} / ${listing.unit})',
                            ),
                          ),
                        if (listing.donationEligible)
                          const DropdownMenuItem(
                            value: 'donation',
                            child: Text('Free / Donation (₹0)'),
                          ),
                      ],
                      onChanged: (v) =>
                          setState(() => claimRoute = v ?? defaultRoute),
                    ),
                    const SizedBox(height: 12),
                    const MessageBanner(
                      type: BannerType.info,
                      child: Text(
                        'Plans changed? Cancel at least 15 minutes before pickup time so someone else nearby can grab it instead.',
                        style: TextStyle(fontSize: 12.5),
                      ),
                    ),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: submitting
                                ? null
                                : () => Navigator.of(ctx).pop(),
                            child: const Text('Cancel'),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: FilledButton(
                            style: FilledButton.styleFrom(
                                backgroundColor: p.primary),
                            onPressed: submitting
                                ? null
                                : () async {
                                    if (!formKey.currentState!.validate()) {
                                      return;
                                    }
                                    setState(() => submitting = true);
                                    await onConfirm(
                                      double.parse(qtyCtrl.text.trim()),
                                      claimRoute,
                                    );
                                    if (ctx.mounted) {
                                      Navigator.of(ctx).pop();
                                    }
                                  },
                            child: Text(submitting
                                ? 'Reserving...'
                                : 'Confirm Reservation'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      );
    },
  );

  qtyCtrl.dispose();
}
