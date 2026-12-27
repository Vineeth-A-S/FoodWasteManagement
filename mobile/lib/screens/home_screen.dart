import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../config/app_theme.dart';
import '../providers/auth_provider.dart';
import '../providers/marketplace_provider.dart';
import '../providers/ui_provider.dart';
import '../utils/labels.dart';
import '../widgets/status_badge.dart';
import 'auth_screen.dart';

/// Everyday-friendly home screen matching web/src/pages/HomePage.jsx.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AuthProvider>().fetchDemoAccounts();
      context.read<MarketplaceProvider>().fetchImpactMetrics();
    });
  }

  int _tabForRole(String role) {
    if (role == 'retailer') return 2;
    if (role == 'household') return 3;
    if (role == 'admin') return 4;
    return 1;
  }

  Future<void> _handleQuickRole(String username, String role) async {
    final auth = context.read<AuthProvider>();
    final ok = await auth.demoLogin(username);
    if (ok && mounted) {
      context.read<UiProvider>().setTab(_tabForRole(role));
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final auth = context.watch<AuthProvider>();
    final market = context.watch<MarketplaceProvider>();
    final ui = context.read<UiProvider>();
    final impact = market.impact;

    return RefreshIndicator(
      color: p.primary,
      onRefresh: () async {
        await Future.wait([
          auth.fetchDemoAccounts(),
          market.fetchImpactMetrics(),
        ]);
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          // Hero Panel
          Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: ui.highContrast
                    ? [p.primary, p.primary]
                    : const [
                        Color(0xFF1B4332),
                        Color(0xFF2D6A4F),
                        Color(0xFF40916C),
                      ],
              ),
              borderRadius: BorderRadius.circular(18),
            ),
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const StatusBadge(
                  value: 'yellow_tag',
                  label: 'Fresh food within 1–3 km of you',
                  icon: Icons.location_on,
                  variantOverride: BadgeVariant.yellow,
                ),
                const SizedBox(height: 12),
                Text(
                  'Save Fresh Food Nearby Before It Goes to Waste',
                  style: AppTheme.displayFont(
                    size: 24,
                    color: Colors.white,
                    height: 1.18,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  'Pick up discounted surprise bags from local bakeries and eateries, track groceries in your home fridge with helpful reminders, and share unopened extras with neighbors or charities.',
                  style: TextStyle(
                    color: Colors.white.withOpacity(0.92),
                    fontSize: 13.5,
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 16),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    FilledButton.icon(
                      onPressed: () => ui.setTab(1),
                      style: FilledButton.styleFrom(
                        backgroundColor: p.yellowTag,
                        foregroundColor: p.yellowTagInk,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      icon: const Icon(Icons.arrow_forward, size: 16),
                      label: const Text('Browse Nearby Food'),
                    ),
                    OutlinedButton(
                      onPressed: () => ui.setTab(2),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white,
                        backgroundColor: Colors.white.withOpacity(0.14),
                        side: BorderSide(color: Colors.white.withOpacity(0.35)),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      child: const Text('Post Shop Deals'),
                    ),
                    OutlinedButton(
                      onPressed: () => ui.setTab(3),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white,
                        backgroundColor: Colors.white.withOpacity(0.14),
                        side: BorderSide(color: Colors.white.withOpacity(0.35)),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      child: const Text('Open My Fridge'),
                    ),
                  ],
                ),
                if (impact != null) ...[
                  const SizedBox(height: 16),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: Colors.white.withOpacity(0.24)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'COMMUNITY SO FAR',
                          style: TextStyle(
                            color: Colors.white.withOpacity(0.85),
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.7,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${impact.confirmedDiversionKg} kg',
                          style: AppTheme.displayFont(
                            size: 28,
                            color: const Color(0xFFFFE169),
                          ),
                        ),
                        const Text(
                          'Fresh food saved from the bin',
                          style: TextStyle(color: Colors.white, fontSize: 12.5),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text('Recovered by shops:',
                                style: TextStyle(color: Colors.white70, fontSize: 12.5)),
                            Text('${impact.valueRecoveryPercent}%',
                                style: AppTheme.monoFont(color: Colors.white, size: 12.5)),
                          ],
                        ),
                        const SizedBox(height: 3),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text('Shared or sold:',
                                style: TextStyle(color: Colors.white70, fontSize: 12.5)),
                            Text('${impact.listingsSummary.collected} bags',
                                style: AppTheme.monoFont(color: Colors.white, size: 12.5)),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),

          const SizedBox(height: 16),

          // Module 1
          HarvestCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const StatusBadge(value: 'active', label: 'Nearby Food'),
                    Icon(Icons.shopping_bag_outlined, color: p.primary),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'Find Discounted & Free Food',
                  style: AppTheme.displayFont(size: 18, color: p.text),
                ),
                const SizedBox(height: 6),
                Text(
                  'See extra fresh food from shops and neighbors close to you, sorted by distance and how soon it needs to be picked up. Exact pickup addresses stay hidden until you reserve.',
                  style: TextStyle(color: p.textMuted, fontSize: 13.5),
                ),
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed: () => ui.setTab(1),
                  style: FilledButton.styleFrom(backgroundColor: p.primary),
                  icon: const Icon(Icons.arrow_forward, size: 16),
                  label: const Text('Browse Food'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // Module 2
          HarvestCard(
            yellowAccent: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    StatusBadge(value: 'yellow_tag', label: 'Yellow Tag Deals'),
                    Icon(Icons.local_offer_outlined, color: Color(0xFF9E6D00)),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'For Bakeries, Cafes & Shops',
                  style: AppTheme.displayFont(size: 18, color: p.text),
                ),
                const SizedBox(height: 6),
                Text(
                  'List unsold end-of-day surprise bags in under a minute with allergy and storage notes. Pickups close automatically when time runs out to keep food safe.',
                  style: TextStyle(color: p.textMuted, fontSize: 13.5),
                ),
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed: () => ui.setTab(2),
                  style: FilledButton.styleFrom(
                    backgroundColor: p.yellowTag,
                    foregroundColor: p.yellowTagInk,
                  ),
                  icon: const Icon(Icons.arrow_forward, size: 16),
                  label: const Text('List a Deal'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // Module 3
          HarvestCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const StatusBadge(
                      value: 'monitoring',
                      label: 'My Fridge',
                      variantOverride: BadgeVariant.info,
                    ),
                    Icon(Icons.kitchen_outlined, color: p.info),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'Track Groceries at Home',
                  style: AppTheme.displayFont(size: 18, color: p.text),
                ),
                const SizedBox(height: 6),
                Text(
                  'Snap a grocery receipt or add items quickly. We remind you about 2 days before they might go bad so you can eat them in time or share unopened extras nearby.',
                  style: TextStyle(color: p.textMuted, fontSize: 13.5),
                ),
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed: () => ui.setTab(3),
                  style: FilledButton.styleFrom(backgroundColor: p.primary),
                  icon: const Icon(Icons.arrow_forward, size: 16),
                  label: const Text('Open My Fridge'),
                ),
              ],
            ),
          ),

          const SizedBox(height: 16),

          // Sample Account Switcher
          HarvestCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(Icons.group_outlined, size: 20, color: p.primary),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Try a Sample Account',
                        style: AppTheme.displayFont(size: 17, color: p.text),
                      ),
                    ),
                    OutlinedButton(
                      onPressed: () {
                        Navigator.of(context).push(
                          MaterialPageRoute(builder: (_) => const AuthScreen()),
                        );
                      },
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 34),
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                      ),
                      child: const Text('Sign In', style: TextStyle(fontSize: 12)),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  auth.user != null
                      ? 'Signed in as ${auth.user!.displayName} (${FriendlyLabels.role(auth.user!.role)}). Switch anytime to see another view.'
                      : 'Pick an account below to explore right away — no password needed.',
                  style: TextStyle(color: p.textMuted, fontSize: 13),
                ),
                const SizedBox(height: 12),
                if (auth.demoAccounts.isEmpty)
                  Text(
                    'Connect to your HarvestLoop server to load sample accounts.',
                    style: TextStyle(color: p.textMuted, fontSize: 12.5),
                  )
                else
                  Column(
                    children: auth.demoAccounts.map((acc) {
                      final isActive = auth.user?.username == acc.username;
                      final roleLabel = FriendlyLabels.role(acc.role);
                      return Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: isActive ? p.primarySoft : p.surfaceAlt,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: isActive ? p.primary : p.border,
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                StatusBadge(value: 'active', label: roleLabel),
                                if (acc.verified)
                                  Icon(Icons.verified_user,
                                      size: 16, color: p.success),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              acc.displayName,
                              style: const TextStyle(fontWeight: FontWeight.w700),
                            ),
                            Text(
                              '${acc.neighborhood} · Within ${acc.serviceRadiusKm} km',
                              style: TextStyle(color: p.textMuted, fontSize: 12),
                            ),
                            const SizedBox(height: 8),
                            SizedBox(
                              width: double.infinity,
                              child: FilledButton.icon(
                                onPressed: () =>
                                    _handleQuickRole(acc.username, acc.role),
                                style: FilledButton.styleFrom(
                                  backgroundColor:
                                      isActive ? p.primary : p.surface,
                                  foregroundColor:
                                      isActive ? Colors.white : p.text,
                                  side: isActive
                                      ? null
                                      : BorderSide(color: p.border),
                                  minimumSize: const Size(0, 38),
                                ),
                                icon: const Icon(Icons.auto_awesome, size: 15),
                                label: Text(isActive
                                    ? 'Currently Signed In'
                                    : 'Continue as $roleLabel'),
                              ),
                            ),
                          ],
                        ),
                      );
                    }).toList(),
                  ),
              ],
            ),
          ),

          const SizedBox(height: 16),

          // Three principle cards
          HarvestCard(
            flat: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.notifications_active_outlined, color: p.urgent),
                const SizedBox(height: 6),
                Text('Helpful 2-Day Reminders',
                    style: AppTheme.displayFont(size: 15.5, color: p.text)),
                const SizedBox(height: 4),
                Text(
                  'Fridge dates are friendly reminders — always check how food looks and smells before eating or sharing it.',
                  style: TextStyle(color: p.textMuted, fontSize: 13),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          HarvestCard(
            flat: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.shield_outlined, color: p.primary),
                const SizedBox(height: 6),
                Text('Your Privacy Comes First',
                    style: AppTheme.displayFont(size: 15.5, color: p.text)),
                const SizedBox(height: 4),
                Text(
                  'Home and shop addresses stay private until a pickup is actually reserved, so everyone can share safely.',
                  style: TextStyle(color: p.textMuted, fontSize: 13),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          HarvestCard(
            flat: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.location_on_outlined, color: p.info),
                const SizedBox(height: 6),
                Text('Less Waste, More Sharing',
                    style: AppTheme.displayFont(size: 15.5, color: p.text)),
                const SizedBox(height: 4),
                Text(
                  'Eat what you buy first, grab local deals next, and pass unopened extras to neighbors or charities before they spoil.',
                  style: TextStyle(color: p.textMuted, fontSize: 13),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
