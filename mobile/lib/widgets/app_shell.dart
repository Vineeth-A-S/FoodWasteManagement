import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../config/app_theme.dart';
import '../providers/auth_provider.dart';
import '../providers/marketplace_provider.dart';
import '../providers/smart_fridge_provider.dart';
import '../providers/ui_provider.dart';
import '../screens/auth_screen.dart';
import '../screens/home_screen.dart';
import '../screens/impact/impact_dashboard_screen.dart';
import '../screens/marketplace/marketplace_screen.dart';
import '../screens/smart_fridge/smart_fridge_screen.dart';
import '../screens/yellow_tag/yellow_tag_screen.dart';
import '../utils/labels.dart';
import 'server_settings_dialog.dart';

/// Mirrors web/src/components/layout/Layout.jsx + Navbar.jsx
/// using an Android-friendly top AppBar + bottom NavigationBar.
class AppShell extends StatelessWidget {
  const AppShell({super.key});

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final ui = context.watch<UiProvider>();
    final auth = context.watch<AuthProvider>();

    final screens = const [
      HomeScreen(),
      MarketplaceScreen(),
      YellowTagScreen(),
      SmartFridgeScreen(),
      ImpactDashboardScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 12,
        title: InkWell(
          onTap: () => ui.setTab(0),
          borderRadius: BorderRadius.circular(10),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(
                  color: p.primary,
                  borderRadius: BorderRadius.circular(9),
                ),
                child: const Icon(Icons.eco, color: Colors.white, size: 18),
              ),
              const SizedBox(width: 8),
              Text(
                'HarvestLoop',
                style: AppTheme.displayFont(size: 19, color: p.primary),
              ),
            ],
          ),
        ),
        actions: [
          IconButton(
            tooltip: 'Data Saver (hide extra images)',
            onPressed: () => ui.toggleLowBandwidth(),
            icon: Icon(
              ui.lowBandwidth ? Icons.wifi_off : Icons.wifi_off_outlined,
              size: 20,
              color: ui.lowBandwidth ? p.primary : p.textMuted,
            ),
            style: ui.lowBandwidth
                ? IconButton.styleFrom(backgroundColor: p.primarySoft)
                : null,
          ),
          IconButton(
            tooltip: 'Easier reading (high contrast)',
            onPressed: () => ui.toggleHighContrast(),
            icon: Icon(
              Icons.contrast,
              size: 20,
              color: ui.highContrast ? p.primary : p.textMuted,
            ),
            style: ui.highContrast
                ? IconButton.styleFrom(backgroundColor: p.primarySoft)
                : null,
          ),
          IconButton(
            tooltip: 'Configure Django API Server URL',
            onPressed: () => showServerSettingsDialog(context),
            icon: Icon(Icons.dns_outlined, size: 20, color: p.textMuted),
          ),
          Padding(
            padding: const EdgeInsets.only(right: 10, left: 2),
            child: auth.user != null
                ? PopupMenuButton<String>(
                    tooltip: '${auth.user!.displayName} (${auth.user!.role})',
                    onSelected: (value) async {
                      if (value == 'switch') {
                        Navigator.of(context).push(
                          MaterialPageRoute(builder: (_) => const AuthScreen()),
                        );
                      } else if (value == 'logout') {
                        await auth.logout();
                        if (context.mounted) {
                          context.read<MarketplaceProvider>().clearUserSessionData();
                          context.read<SmartFridgeProvider>().clearUserSessionData();
                          Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => const AuthScreen()),
                          );
                        }
                      }
                    },
                    itemBuilder: (_) => [
                      PopupMenuItem(
                        enabled: false,
                        child: Text(
                          '${auth.user!.displayName}\n(${FriendlyLabels.role(auth.user!.role)})',
                          style: TextStyle(
                            color: p.text,
                            fontWeight: FontWeight.w700,
                            fontSize: 13,
                          ),
                        ),
                      ),
                      const PopupMenuDivider(),
                      const PopupMenuItem(
                        value: 'switch',
                        child: Row(
                          children: [
                            Icon(Icons.swap_horiz, size: 18),
                            SizedBox(width: 8),
                            Text('Switch Account'),
                          ],
                        ),
                      ),
                      const PopupMenuItem(
                        value: 'logout',
                        child: Row(
                          children: [
                            Icon(Icons.logout, size: 18),
                            SizedBox(width: 8),
                            Text('Sign Out'),
                          ],
                        ),
                      ),
                    ],
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: p.successSoft,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: p.successBorder),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.person, size: 14, color: p.success),
                          const SizedBox(width: 4),
                          Text(
                            FriendlyLabels.role(auth.user!.role),
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: p.success,
                            ),
                          ),
                        ],
                      ),
                    ),
                  )
                : FilledButton.icon(
                    onPressed: () {
                      Navigator.of(context).push(
                        MaterialPageRoute(builder: (_) => const AuthScreen()),
                      );
                    },
                    style: FilledButton.styleFrom(
                      backgroundColor: p.primary,
                      minimumSize: const Size(0, 34),
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(9),
                      ),
                    ),
                    icon: const Icon(Icons.login, size: 14),
                    label: const Text('Sign in', style: TextStyle(fontSize: 12)),
                  ),
          ),
        ],
      ),
      body: IndexedStack(
        index: ui.currentTabIndex,
        children: screens,
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: p.border, width: 1)),
        ),
        child: NavigationBar(
          backgroundColor: p.surface,
          indicatorColor: p.primarySoft,
          selectedIndex: ui.currentTabIndex,
          onDestinationSelected: ui.setTab,
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
          destinations: const [
            NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home),
              label: 'Home',
            ),
            NavigationDestination(
              icon: Icon(Icons.shopping_bag_outlined),
              selectedIcon: Icon(Icons.shopping_bag),
              label: 'Nearby',
            ),
            NavigationDestination(
              icon: Icon(Icons.local_offer_outlined),
              selectedIcon: Icon(Icons.local_offer),
              label: 'Deals',
            ),
            NavigationDestination(
              icon: Icon(Icons.kitchen_outlined),
              selectedIcon: Icon(Icons.kitchen),
              label: 'My Fridge',
            ),
            NavigationDestination(
              icon: Icon(Icons.bar_chart_outlined),
              selectedIcon: Icon(Icons.bar_chart),
              label: 'Impact',
            ),
          ],
        ),
      ),
    );
  }
}
