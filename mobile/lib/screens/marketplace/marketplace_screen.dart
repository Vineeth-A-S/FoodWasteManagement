import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../providers/marketplace_provider.dart';
import '../../widgets/empty_state.dart';
import '../../widgets/message_banner.dart';
import '../../widgets/status_badge.dart';
import '../auth_screen.dart';
import 'listing_card.dart';
import 'reservation_modal.dart';

const _sortPresets = [
  {'id': 'best', 'label': 'Best Match', 'a': 0.45, 'b': 0.35, 'g': 0.20},
  {'id': 'closest', 'label': 'Closest', 'a': 0.80, 'b': 0.10, 'g': 0.10},
  {'id': 'soonest', 'label': 'Ending Soon', 'a': 0.15, 'b': 0.75, 'g': 0.10},
  {'id': 'favorites', 'label': 'My Tastes', 'a': 0.20, 'b': 0.20, 'g': 0.60},
];

/// Everyday-friendly Nearby Surplus Food screen matching MarketplacePage.jsx.
class MarketplaceScreen extends StatefulWidget {
  const MarketplaceScreen({super.key});

  @override
  State<MarketplaceScreen> createState() => _MarketplaceScreenState();
}

class _MarketplaceScreenState extends State<MarketplaceScreen> {
  String _tab = 'discover';
  String _sortPreset = 'best';
  int? _lastUserId;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadData());
  }

  Future<void> _loadData() async {
    final auth = context.read<AuthProvider>();
    final market = context.read<MarketplaceProvider>();
    await market.fetchListings(
      lat: auth.user?.latitude,
      lon: auth.user?.longitude,
    );
    if (auth.user != null) {
      await Future.wait([
        market.fetchReservations(scope: 'all'),
        market.fetchAlerts(),
      ]);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final auth = context.watch<AuthProvider>();
    final market = context.watch<MarketplaceProvider>();

    if (_lastUserId != auth.user?.id) {
      _lastUserId = auth.user?.id;
      WidgetsBinding.instance.addPostFrameCallback((_) => _loadData());
    }

    return RefreshIndicator(
      color: p.primary,
      onRefresh: _loadData,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          Text(
            'Nearby Surplus Food',
            style: AppTheme.displayFont(size: 22, color: p.text),
          ),
          const SizedBox(height: 4),
          Text(
            'Fresh extra food from local shops and neighbors within ${market.radiusKm.toStringAsFixed(1)} km of you.',
            style: TextStyle(color: p.textMuted, fontSize: 13),
          ),
          const SizedBox(height: 12),

          // Sub-tabs
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _SubTabButton(
                  active: _tab == 'discover',
                  icon: Icons.location_on_outlined,
                  label: 'Nearby Food (${market.listings.length})',
                  onTap: () => setState(() => _tab = 'discover'),
                ),
                const SizedBox(width: 8),
                _SubTabButton(
                  active: _tab == 'reservations',
                  icon: Icons.inventory_2_outlined,
                  label: 'My Pickups (${market.reservations.length})',
                  onTap: () => setState(() => _tab = 'reservations'),
                ),
                const SizedBox(width: 8),
                _SubTabButton(
                  active: _tab == 'alerts',
                  icon: Icons.notifications_outlined,
                  label: 'Notifications (${market.unacknowledgedAlertCount})',
                  onTap: () => setState(() => _tab = 'alerts'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          if (market.toast != null)
            MessageBanner(
              type: BannerType.success,
              onDismiss: market.clearMessages,
              child: Text(market.toast!),
            ),
          if (market.error != null)
            MessageBanner(
              type: BannerType.error,
              onDismiss: market.clearMessages,
              child: Text(market.error!),
            ),
          if (auth.user == null)
            MessageBanner(
              type: BannerType.warn,
              child: GestureDetector(
                onTap: () {
                  Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const AuthScreen()),
                  );
                },
                child: const Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(text: 'Showing food near JP Nagar. '),
                      TextSpan(
                        text: 'Sign in',
                        style: TextStyle(
                            decoration: TextDecoration.underline,
                            fontWeight: FontWeight.w700),
                      ),
                      TextSpan(
                          text:
                              ' to reserve food and see the exact pickup address.'),
                    ],
                  ),
                ),
              ),
            ),

          if (_tab == 'discover') ...[
            HarvestCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.tune, size: 18, color: p.primary),
                          const SizedBox(width: 6),
                          const Text('Filter Nearby Food',
                              style: TextStyle(fontWeight: FontWeight.w700)),
                        ],
                      ),
                      IconButton(
                        tooltip: 'Refresh',
                        icon: const Icon(Icons.refresh, size: 20),
                        onPressed: _loadData,
                      ),
                    ],
                  ),
                  Text(
                    'Distance: within ${market.radiusKm.toStringAsFixed(1)} km',
                    style: TextStyle(
                      color: p.textMuted,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  Slider(
                    value: market.radiusKm,
                    min: 1.0,
                    max: 5.0,
                    divisions: 8,
                    activeColor: p.primary,
                    label: '${market.radiusKm} km',
                    onChanged: (v) => market.updateFilters(radiusKm: v),
                    onChangeEnd: (_) => _loadData(),
                  ),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          value: market.moduleSource,
                          isExpanded: true,
                          decoration: const InputDecoration(labelText: 'From'),
                          items: const [
                            DropdownMenuItem(value: '', child: Text('All')),
                            DropdownMenuItem(
                                value: 'yellow_tag', child: Text('Local Shops')),
                            DropdownMenuItem(
                                value: 'household_surplus',
                                child: Text('Neighbors')),
                          ],
                          onChanged: (v) {
                            market.updateFilters(moduleSource: v ?? '');
                            _loadData();
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          value: market.route,
                          isExpanded: true,
                          decoration: const InputDecoration(labelText: 'Price'),
                          items: const [
                            DropdownMenuItem(value: '', child: Text('All Offers')),
                            DropdownMenuItem(
                                value: 'sale', child: Text('Discounted')),
                            DropdownMenuItem(
                                value: 'donation', child: Text('Free')),
                          ],
                          onChanged: (v) {
                            market.updateFilters(route: v ?? '');
                            _loadData();
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    value: market.category,
                    decoration: const InputDecoration(labelText: 'Food Type'),
                    items: const [
                      DropdownMenuItem(value: '', child: Text('All Food Types')),
                      DropdownMenuItem(value: 'bakery', child: Text('Bakery')),
                      DropdownMenuItem(
                          value: 'prepared_food', child: Text('Cooked Meals')),
                      DropdownMenuItem(
                          value: 'produce', child: Text('Fruits & Veggies')),
                      DropdownMenuItem(
                          value: 'dairy', child: Text('Dairy & Chilled')),
                      DropdownMenuItem(
                          value: 'packaged', child: Text('Pantry Items')),
                    ],
                    onChanged: (v) {
                      market.updateFilters(category: v ?? '');
                      _loadData();
                    },
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Sort by:',
                    style: TextStyle(
                      fontSize: 12.5,
                      color: p.textMuted,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: _sortPresets.map((preset) {
                      final id = preset['id'] as String;
                      final active = _sortPreset == id;
                      return ChoiceChip(
                        label: Text(preset['label'] as String),
                        selected: active,
                        selectedColor: p.primarySoft,
                        labelStyle: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: active ? p.primary : p.text,
                        ),
                        onSelected: (_) {
                          setState(() => _sortPreset = id);
                          market.updateFilters(
                            alpha: preset['a'] as double,
                            beta: preset['b'] as double,
                            gamma: preset['g'] as double,
                          );
                          _loadData();
                        },
                      );
                    }).toList(),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (market.loading)
              const HarvestCard(
                child: Center(
                  child: Padding(
                    padding: EdgeInsets.all(20),
                    child: CircularProgressIndicator(),
                  ),
                ),
              )
            else if (market.listings.isEmpty)
              const EmptyState(
                icon: Icons.location_off_outlined,
                title: 'No food available nearby right now',
                description:
                    'Try increasing the distance slider or clearing your filters to see more listings.',
              )
            else
              ...market.listings.map(
                (item) => Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: ListingCard(
                    listing: item,
                    canReserve: auth.user != null,
                    onReserve: () {
                      showReservationModal(
                        context: context,
                        listing: item,
                        userRole: auth.user?.role,
                        onConfirm: (qty, route) async {
                          final ok = await market.reserveListing(
                            listingId: item.id,
                            quantity: qty,
                            claimRoute: route,
                          );
                          if (ok) await _loadData();
                        },
                      );
                    },
                  ),
                ),
              ),
          ],

          if (_tab == 'reservations')
            HarvestCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('My Pickups',
                      style: AppTheme.displayFont(size: 18, color: p.text)),
                  const SizedBox(height: 10),
                  if (auth.user == null)
                    Text('Sign in to see and manage your reserved pickups.',
                        style: TextStyle(color: p.textMuted))
                  else if (market.reservations.isEmpty)
                    Text(
                      'You haven\'t reserved anything yet. Check Nearby Food to grab a bag!',
                      style: TextStyle(color: p.textMuted),
                    )
                  else
                    ...market.reservations.map(
                      (res) => Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: p.surfaceAlt,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: p.border),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                Text(res.listingTitle,
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w700)),
                                StatusBadge(value: res.status),
                                StatusBadge(
                                  value: 'yellow_tag',
                                  label: 'Pickup Code: ${res.pickupCode}',
                                  mono: true,
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '${res.quantity} ${res.listingUnit} (${res.claimRoute == "donation" ? "Free" : "Paid"}) · From: ${res.donorName} · For: ${res.recipientName}',
                              style: TextStyle(color: p.textMuted, fontSize: 12.5),
                            ),
                            const SizedBox(height: 4),
                            Text.rich(
                              TextSpan(
                                style: const TextStyle(fontSize: 12.5),
                                children: [
                                  const TextSpan(
                                      text: 'Pickup Address: ',
                                      style: TextStyle(fontWeight: FontWeight.w700)),
                                  TextSpan(text: res.pickupAddress),
                                ],
                              ),
                            ),
                            if (res.status == 'confirmed') ...[
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  FilledButton.icon(
                                    onPressed: () async {
                                      await market.confirmReservation(
                                        reservationId: res.id,
                                        packagingOk: true,
                                        handoverNotes:
                                            'Picked up in good condition.',
                                      );
                                      await _loadData();
                                    },
                                    style: FilledButton.styleFrom(
                                      backgroundColor: p.primary,
                                      minimumSize: const Size(0, 36),
                                    ),
                                    icon: const Icon(Icons.check_circle_outline,
                                        size: 15),
                                    label: const Text('Picked Up',
                                        style: TextStyle(fontSize: 12)),
                                  ),
                                  OutlinedButton(
                                    onPressed: () async {
                                      await market.confirmReservation(
                                        reservationId: res.id,
                                        packagingOk: false,
                                        handoverNotes:
                                            'Packaging looked damaged; paused to keep everyone safe.',
                                      );
                                      await _loadData();
                                    },
                                    style: OutlinedButton.styleFrom(
                                      backgroundColor: p.urgentSoft,
                                      foregroundColor: p.urgent,
                                      side: BorderSide(color: p.urgentBorder),
                                      minimumSize: const Size(0, 36),
                                    ),
                                    child: const Text('Report Problem',
                                        style: TextStyle(fontSize: 12)),
                                  ),
                                  OutlinedButton.icon(
                                    onPressed: () async {
                                      await market.cancelReservation(
                                        reservationId: res.id,
                                        reason: 'Could not make it in time.',
                                      );
                                      await _loadData();
                                    },
                                    style: OutlinedButton.styleFrom(
                                      minimumSize: const Size(0, 36),
                                    ),
                                    icon: const Icon(Icons.cancel_outlined,
                                        size: 15),
                                    label: const Text('Cancel',
                                        style: TextStyle(fontSize: 12)),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),

          if (_tab == 'alerts')
            HarvestCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Nearby Food Notifications',
                      style: AppTheme.displayFont(size: 18, color: p.text)),
                  const SizedBox(height: 10),
                  if (auth.user == null)
                    Text(
                      'Sign in to see notifications about new food near you.',
                      style: TextStyle(color: p.textMuted),
                    )
                  else if (market.alerts.isEmpty)
                    Text(
                      'You\'re all caught up — no notifications yet.',
                      style: TextStyle(color: p.textMuted),
                    )
                  else
                    ...market.alerts.map(
                      (al) => Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: al.acknowledged ? p.surface : p.primarySoft,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: p.border),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                StatusBadge(value: al.deliveryStatus),
                                Text(
                                  '${al.distanceKm} km away',
                                  style: TextStyle(
                                      fontSize: 12, color: p.textMuted),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(al.message,
                                style: const TextStyle(
                                    fontWeight: FontWeight.w500)),
                            if (!al.acknowledged) ...[
                              const SizedBox(height: 8),
                              FilledButton(
                                onPressed: () =>
                                    market.acknowledgeAlert(al.id),
                                style: FilledButton.styleFrom(
                                  backgroundColor: p.primary,
                                  minimumSize: const Size(0, 34),
                                ),
                                child: const Text('Got it',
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
        ],
      ),
    );
  }
}

class _SubTabButton extends StatelessWidget {
  final bool active;
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _SubTabButton({
    required this.active,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    return FilledButton.icon(
      onPressed: onTap,
      style: FilledButton.styleFrom(
        backgroundColor: active ? p.primary : p.surface,
        foregroundColor: active ? Colors.white : p.text,
        side: active ? null : BorderSide(color: p.border),
        minimumSize: const Size(0, 38),
        padding: const EdgeInsets.symmetric(horizontal: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
      icon: Icon(icon, size: 15),
      label: Text(label, style: const TextStyle(fontSize: 12.5)),
    );
  }
}
