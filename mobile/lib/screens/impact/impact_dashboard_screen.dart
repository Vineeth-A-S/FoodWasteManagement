import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../providers/marketplace_provider.dart';
import '../../utils/labels.dart';
import '../../widgets/message_banner.dart';
import '../../widgets/status_badge.dart';

/// Mirrors web/src/features/marketplace/ImpactDashboard.jsx.
class ImpactDashboardScreen extends StatefulWidget {
  const ImpactDashboardScreen({super.key});

  @override
  State<ImpactDashboardScreen> createState() => _ImpactDashboardScreenState();
}

class _ImpactDashboardScreenState extends State<ImpactDashboardScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<MarketplaceProvider>().fetchImpactMetrics();
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final market = context.watch<MarketplaceProvider>();
    final impact = market.impact;

    return RefreshIndicator(
      color: p.primary,
      onRefresh: () => market.fetchImpactMetrics(),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  'Our Community Impact',
                  style: AppTheme.displayFont(size: 22, color: p.text),
                ),
              ),
              FilledButton(
                onPressed: () => market.fetchImpactMetrics(),
                style: FilledButton.styleFrom(
                  backgroundColor: p.primary,
                  minimumSize: const Size(0, 36),
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                ),
                child: const Text('Refresh', style: TextStyle(fontSize: 12)),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (market.error != null)
            MessageBanner(
              type: BannerType.error,
              onDismiss: market.clearMessages,
              child: Text(market.error!),
            ),
          if (impact == null)
            const HarvestCard(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator()),
              ),
            )
          else ...[
            _KpiCard(
              title: 'Food Saved',
              value: '${impact.confirmedDiversionKg} kg',
              subtitle:
                  'Bought: ${impact.soldDiversionKg} kg · Shared free: ${impact.donatedDiversionKg} kg',
              icon: Icons.scale_outlined,
              iconColor: p.primary,
              badge: StatusBadge(
                value: 'info',
                label: 'Monthly goal: ${impact.monthlyTargetKgRange}',
                variantOverride: BadgeVariant.info,
              ),
            ),
            const SizedBox(height: 10),
            _KpiCard(
              title: 'Earned Back by Shops',
              value: '${impact.valueRecoveryPercent}%',
              subtitle:
                  '₹${impact.receivedValueInr} recovered out of ₹${impact.preDiscountValueInr}',
              icon: Icons.currency_rupee,
              iconColor: const Color(0xFF9E6D00),
              yellowAccent: true,
              badge: const StatusBadge(
                value: 'yellow_tag',
                label: 'Typical goal: 30–40%',
              ),
            ),
            const SizedBox(height: 10),
            _KpiCard(
              title: 'Notification Speed',
              value: '${impact.alertLatencyMedianS}s',
              subtitle: 'Average time to reach nearby users',
              icon: Icons.schedule,
              iconColor: p.info,
              badge: StatusBadge(
                value: 'active',
                label: 'Goal: under ${impact.alertTargetS}s',
              ),
            ),
            const SizedBox(height: 10),
            _KpiCard(
              title: 'Needs Attention',
              value:
                  '${impact.exceptions.pausedListings + impact.exceptions.cancelledReservations}',
              subtitle:
                  'On hold: ${impact.exceptions.pausedListings} · Cancelled: ${impact.exceptions.cancelledReservations} · Unread alerts: ${impact.exceptions.unacknowledgedAlerts}',
              icon: Icons.error_outline,
              iconColor: p.urgent,
            ),
            const SizedBox(height: 16),
            HarvestCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.bar_chart, size: 20, color: p.primary),
                      const SizedBox(width: 6),
                      Text('What Happened to Listed Food',
                          style: AppTheme.displayFont(size: 17, color: p.text)),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'We only count food as saved after it is actually picked up — expired or damaged items are tracked separately.',
                    style: TextStyle(color: p.textMuted, fontSize: 12.5),
                  ),
                  const SizedBox(height: 10),
                  _StatRow('Total Bags & Items Listed',
                      impact.listingsSummary.total),
                  _StatRow('Available Right Now',
                      impact.listingsSummary.active),
                  _StatRow('Picked Up & Saved',
                      impact.listingsSummary.collected),
                  _StatRow('Pickup Time Ended',
                      impact.listingsSummary.expired),
                  _StatRow('Flagged Unsafe / Damaged',
                      impact.listingsSummary.damaged,
                      last: true),
                ],
              ),
            ),
            const SizedBox(height: 16),
            HarvestCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.timeline, size: 20, color: p.primary),
                      const SizedBox(width: 6),
                      Text('Recent Activity',
                          style: AppTheme.displayFont(size: 17, color: p.text)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  ...impact.recentEvents.map((ev) {
                    final dt = DateTime.tryParse(ev.createdAt)?.toLocal();
                    final ts = dt != null
                        ? DateFormat('dd MMM, hh:mm a').format(dt)
                        : ev.createdAt;
                    return Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: p.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Wrap(
                            spacing: 6,
                            runSpacing: 4,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              StatusBadge(
                                value: ev.newFoodStatus.isNotEmpty
                                    ? ev.newFoodStatus
                                    : 'active',
                                label: FriendlyLabels.status(ev.eventType),
                              ),
                              Text(ev.actorName,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 12.5)),
                              Text(ts,
                                  style: AppTheme.monoFont(
                                      size: 10.5, color: p.textMuted)),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(ev.reason,
                              style:
                                  TextStyle(color: p.textMuted, fontSize: 12.5)),
                        ],
                      ),
                    );
                  }),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _KpiCard extends StatelessWidget {
  final String title;
  final String value;
  final String subtitle;
  final IconData icon;
  final Color iconColor;
  final bool yellowAccent;
  final Widget? badge;

  const _KpiCard({
    required this.title,
    required this.value,
    required this.subtitle,
    required this.icon,
    required this.iconColor,
    this.yellowAccent = false,
    this.badge,
  });

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    return HarvestCard(
      yellowAccent: yellowAccent,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(title,
                  style: TextStyle(color: p.textMuted, fontSize: 13)),
              Icon(icon, color: iconColor, size: 20),
            ],
          ),
          const SizedBox(height: 6),
          Text(value, style: AppTheme.displayFont(size: 28, color: p.text)),
          const SizedBox(height: 4),
          Text(subtitle, style: TextStyle(color: p.textMuted, fontSize: 12.5)),
          if (badge != null) ...[
            const SizedBox(height: 8),
            badge!,
          ],
        ],
      ),
    );
  }
}

class _StatRow extends StatelessWidget {
  final String label;
  final int count;
  final bool last;

  const _StatRow(this.label, this.count, {this.last = false});

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10),
      decoration: last
          ? null
          : BoxDecoration(border: Border(bottom: BorderSide(color: p.border))),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 13.5)),
          Text('$count', style: AppTheme.monoFont(size: 13.5, color: p.text)),
        ],
      ),
    );
  }
}
