import 'package:flutter/material.dart';

import '../../config/app_theme.dart';
import '../../models/listing_model.dart';
import '../../utils/labels.dart';
import '../../widgets/countdown_timer.dart';
import '../../widgets/status_badge.dart';

/// Mirrors web/src/features/marketplace/ListingCard.jsx.
class ListingCard extends StatelessWidget {
  final SurplusListingModel listing;
  final bool canReserve;
  final VoidCallback onReserve;

  const ListingCard({
    super.key,
    required this.listing,
    required this.canReserve,
    required this.onReserve,
  });

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final isYellow = listing.moduleSource == 'yellow_tag';
    final isDonationOnly = listing.route == 'donation';

    return HarvestCard(
      yellowAccent: isYellow,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 6,
            runSpacing: 6,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              StatusBadge(value: listing.moduleSource),
              StatusBadge(value: listing.category),
              CountdownTimer(deadline: listing.collectionDeadline),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            listing.title,
            style: AppTheme.displayFont(size: 17, color: p.text),
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              Flexible(
                child: Text(
                  listing.donorName,
                  style: TextStyle(color: p.textMuted, fontSize: 13),
                ),
              ),
              if (listing.donorVerified) ...[
                const SizedBox(width: 6),
                const StatusBadge(
                  value: 'active',
                  label: 'Verified',
                  icon: Icons.verified_user,
                ),
              ],
            ],
          ),
          if (listing.description.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              listing.description,
              style: TextStyle(color: p.textMuted, fontSize: 13),
            ),
          ],
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: p.surfaceAlt,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Flexible(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.location_on_outlined,
                              size: 14, color: p.text),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              listing.distanceKm != null
                                  ? '${listing.distanceKm} km away'
                                  : listing.neighborhood,
                              style: const TextStyle(
                                  fontSize: 12.5, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (listing.rankingScore != null)
                      StatusBadge(
                        value: 'info',
                        label: FriendlyLabels.matchLabel(listing.rankingScore!),
                        variantOverride: BadgeVariant.info,
                      ),
                  ],
                ),
                const SizedBox(height: 5),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      listing.coordinatesMasked
                          ? Icons.visibility_off_outlined
                          : Icons.lock_open_outlined,
                      size: 13,
                      color: listing.coordinatesMasked ? p.textMuted : p.success,
                    ),
                    const SizedBox(width: 5),
                    Expanded(
                      child: Text(
                        listing.pickupAddress,
                        style: TextStyle(color: p.textMuted, fontSize: 12),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Text.rich(
            TextSpan(
              style: TextStyle(color: p.textMuted, fontSize: 12.5),
              children: [
                const TextSpan(
                    text: 'Storage: ',
                    style: TextStyle(fontWeight: FontWeight.w700)),
                TextSpan(
                  text: listing.storageNotes.isNotEmpty
                      ? listing.storageNotes
                      : 'Not provided',
                ),
              ],
            ),
          ),
          if (listing.allergens.isNotEmpty) ...[
            const SizedBox(height: 4),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.warning_amber_rounded,
                    size: 14, color: Color(0xFF7A4400)),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    'Allergens: ${listing.allergens}',
                    style: const TextStyle(
                      fontSize: 12.5,
                      color: Color(0xFF7A4400),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ],
          const Divider(height: 22),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (isDonationOnly)
                      const StatusBadge(
                        value: 'active',
                        label: 'Free Donation',
                      )
                    else
                      Wrap(
                        spacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Text(
                            '₹${listing.salePrice.toStringAsFixed(listing.salePrice % 1 == 0 ? 0 : 2)}',
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                              color: p.primary,
                            ),
                          ),
                          if (listing.preDiscountValue > 0)
                            Text(
                              '₹${listing.preDiscountValue.toStringAsFixed(0)}',
                              style: TextStyle(
                                color: p.textMuted,
                                fontSize: 12.5,
                                decoration: TextDecoration.lineThrough,
                              ),
                            ),
                          if (listing.discountPercent > 0)
                            StatusBadge(
                              value: 'yellow_tag',
                              label: '-${listing.discountPercent}%',
                            ),
                        ],
                      ),
                    const SizedBox(height: 4),
                    Text(
                      '${listing.remainingQuantity} of ${listing.totalQuantity} ${listing.unit} left (${listing.unitWeightKg} kg each)',
                      style: AppTheme.monoFont(size: 11, color: p.textMuted),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              FilledButton(
                onPressed: (!canReserve || listing.remainingQuantity <= 0)
                    ? null
                    : onReserve,
                style: FilledButton.styleFrom(
                  backgroundColor: isYellow ? p.yellowTag : p.primary,
                  foregroundColor: isYellow ? p.yellowTagInk : Colors.white,
                  minimumSize: const Size(0, 40),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
                child: Text(
                  listing.remainingQuantity <= 0
                      ? 'Sold Out'
                      : 'Reserve',
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
