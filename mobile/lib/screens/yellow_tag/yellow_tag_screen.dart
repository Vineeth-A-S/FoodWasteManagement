import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../providers/marketplace_provider.dart';
import '../../providers/yellow_tag_provider.dart';
import '../../widgets/countdown_timer.dart';
import '../../widgets/message_banner.dart';
import '../../widgets/status_badge.dart';
import 'bundle_form.dart';

/// Mirrors web/src/features/yellowTag/YellowTagPage.jsx.
class YellowTagScreen extends StatefulWidget {
  const YellowTagScreen({super.key});

  @override
  State<YellowTagScreen> createState() => _YellowTagScreenState();
}

class _YellowTagScreenState extends State<YellowTagScreen> {
  int? _lastUserId;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _reload());
  }

  Future<void> _reload() async {
    final yt = context.read<YellowTagProvider>();
    final auth = context.read<AuthProvider>();
    final market = context.read<MarketplaceProvider>();
    await yt.fetchBundles();
    if (auth.user != null) {
      await market.fetchReservations(scope: 'incoming');
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final auth = context.watch<AuthProvider>();
    final yt = context.watch<YellowTagProvider>();
    final market = context.watch<MarketplaceProvider>();

    if (_lastUserId != auth.user?.id) {
      _lastUserId = auth.user?.id;
      WidgetsBinding.instance.addPostFrameCallback((_) => _reload());
    }

    final isRetailer = auth.user?.isRetailerOrAdmin == true;

    return RefreshIndicator(
      color: p.primary,
      onRefresh: _reload,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          Row(
            children: [
              const Icon(Icons.local_offer, color: Color(0xFFB57D00), size: 24),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Yellow Tag Shop Deals',
                  style: AppTheme.displayFont(size: 22, color: p.text),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'Local bakeries, cafes, restaurants, and grocers list end-of-day surprise bags for discounted sale or free donation.',
            style: TextStyle(color: p.textMuted, fontSize: 13),
          ),
          if (!isRetailer) ...[
            const SizedBox(height: 12),
            FilledButton.icon(
              onPressed: () => auth.demoLogin('bakery_yellowtag'),
              style: FilledButton.styleFrom(
                backgroundColor: p.yellowTag,
                foregroundColor: p.yellowTagInk,
              ),
              icon: const Icon(Icons.storefront, size: 18),
              label: const Text('Try as Artisan Crust Bakery'),
            ),
          ],
          const SizedBox(height: 12),

          if (yt.toast != null)
            MessageBanner(
              type: BannerType.success,
              onDismiss: yt.clearMessages,
              child: Text(yt.toast!),
            ),
          if (yt.error != null)
            MessageBanner(
              type: BannerType.error,
              onDismiss: yt.clearMessages,
              child: Text(yt.error!),
            ),

          if (isRetailer) ...[
            BundleForm(
              user: auth.user!,
              disabled: yt.loading,
              onPublish: (payload) async {
                final ok = await yt.publishBundle(payload);
                if (ok) await _reload();
                return ok;
              },
            ),
            const SizedBox(height: 16),
          ] else
            const MessageBanner(
              type: BannerType.info,
              child: Text(
                'Browsing current shop deals. Sign in as a local shop to post surprise bags, pause deals, or confirm customer pickups.',
              ),
            ),

          if (isRetailer && market.reservations.isNotEmpty) ...[
            HarvestCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Upcoming Pickups',
                      style: AppTheme.displayFont(size: 18, color: p.text)),
                  const SizedBox(height: 10),
                  ...market.reservations.map(
                    (res) => Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: p.surfaceAlt,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: p.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: [
                              Text(res.listingTitle,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700)),
                              StatusBadge(value: res.status),
                              StatusBadge(
                                value: 'yellow_tag',
                                label: 'CODE: ${res.pickupCode}',
                                mono: true,
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'For: ${res.recipientName} · ${res.quantity} ${res.listingUnit} (${res.claimRoute == "donation" ? "Free" : "Paid"})',
                            style: TextStyle(color: p.textMuted, fontSize: 12.5),
                          ),
                          if (res.status == 'confirmed') ...[
                            const SizedBox(height: 8),
                            FilledButton.icon(
                              onPressed: () async {
                                await market.confirmReservation(
                                  reservationId: res.id,
                                  packagingOk: true,
                                  handoverNotes: 'Confirmed by shop at pickup.',
                                );
                                await _reload();
                              },
                              style: FilledButton.styleFrom(
                                backgroundColor: p.primary,
                                minimumSize: const Size(0, 36),
                              ),
                              icon: const Icon(Icons.check_circle_outline,
                                  size: 15),
                              label: const Text('Mark Picked Up',
                                  style: TextStyle(fontSize: 12)),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
          ],

          Text('All Shop Deals',
              style: AppTheme.displayFont(size: 18, color: p.text)),
          const SizedBox(height: 10),
          if (yt.loading && yt.bundles.isEmpty)
            const Center(
                child: Padding(
                    padding: EdgeInsets.all(24),
                    child: CircularProgressIndicator()))
          else
            ...yt.bundles.map((b) {
              final canManage = auth.user != null &&
                  (b.donor == auth.user!.id || auth.user!.role == 'admin');
              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: HarvestCard(
                  yellowAccent: true,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          StatusBadge(value: b.platformStatus),
                          StatusBadge(value: b.foodStatus),
                          CountdownTimer(deadline: b.collectionDeadline),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(b.title,
                          style: AppTheme.displayFont(size: 16.5, color: p.text)),
                      const SizedBox(height: 4),
                      Text(
                        '${b.donorName} · ${b.neighborhood} · ${b.remainingQuantity}/${b.totalQuantity} ${b.unit}',
                        style: TextStyle(color: p.textMuted, fontSize: 12.5),
                      ),
                      const SizedBox(height: 6),
                      Text.rich(
                        TextSpan(
                          style: const TextStyle(fontSize: 13),
                          children: [
                            const TextSpan(
                                text: 'Price: ',
                                style: TextStyle(fontWeight: FontWeight.w700)),
                            TextSpan(text: '₹${b.salePrice.toStringAsFixed(0)} '),
                            TextSpan(
                              text:
                                  '(Usually ₹${b.preDiscountValue.toStringAsFixed(0)})',
                              style: TextStyle(color: p.textMuted),
                            ),
                            TextSpan(
                              text:
                                  ' · Free for charities: ${b.donationEligible ? "Yes" : "No"}',
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Allergens: ${b.allergens.isNotEmpty ? b.allergens : "None listed"}',
                        style: TextStyle(color: p.textMuted, fontSize: 12.5),
                      ),
                      Text(
                        'Storage: ${b.storageNotes.isNotEmpty ? b.storageNotes : "Missing!"}',
                        style: TextStyle(color: p.textMuted, fontSize: 12.5),
                      ),
                      if (b.pauseReason.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          'On hold because: ${b.pauseReason}',
                          style: TextStyle(
                            color: p.urgent,
                            fontWeight: FontWeight.w600,
                            fontSize: 12.5,
                          ),
                        ),
                      ],
                      if (canManage) ...[
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            if (b.platformStatus == 'active')
                              OutlinedButton.icon(
                                onPressed: () => yt.pauseBundle(
                                  listingId: b.id,
                                  reason:
                                      'Paused by shop to double-check quality.',
                                ),
                                style: OutlinedButton.styleFrom(
                                  backgroundColor: p.urgentSoft,
                                  foregroundColor: p.urgent,
                                  side: BorderSide(color: p.urgentBorder),
                                  minimumSize: const Size(0, 36),
                                ),
                                icon: const Icon(Icons.pause_circle_outline,
                                    size: 16),
                                label: const Text('Pause Deal',
                                    style: TextStyle(fontSize: 12)),
                              ),
                            if (b.platformStatus == 'paused')
                              FilledButton.icon(
                                onPressed: () => yt.resumeBundle(b.id),
                                style: FilledButton.styleFrom(
                                  backgroundColor: p.primary,
                                  minimumSize: const Size(0, 36),
                                ),
                                icon: const Icon(Icons.play_circle_outline,
                                    size: 16),
                                label: const Text('Make Available Again',
                                    style: TextStyle(fontSize: 12)),
                              ),
                            OutlinedButton.icon(
                              onPressed: () {
                                final parsed =
                                    DateTime.tryParse(b.collectionDeadline) ??
                                        DateTime.now();
                                final extended = parsed
                                    .toUtc()
                                    .add(const Duration(hours: 4))
                                    .toIso8601String();
                                yt.testExtendDeadline(
                                  listingId: b.id,
                                  newDeadlineIso: extended,
                                );
                              },
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size(0, 36),
                              ),
                              icon: const Icon(Icons.lock_clock_outlined,
                                  size: 16),
                              label: const Text('Pickup Time Locked',
                                  style: TextStyle(fontSize: 12)),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }
}
