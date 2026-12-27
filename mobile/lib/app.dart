import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'config/app_theme.dart';
import 'providers/auth_provider.dart';
import 'providers/marketplace_provider.dart';
import 'providers/smart_fridge_provider.dart';
import 'providers/ui_provider.dart';
import 'providers/yellow_tag_provider.dart';
import 'widgets/app_shell.dart';

class HarvestLoopApp extends StatefulWidget {
  const HarvestLoopApp({super.key});

  @override
  State<HarvestLoopApp> createState() => _HarvestLoopAppState();
}

class _HarvestLoopAppState extends State<HarvestLoopApp> {
  final _uiProvider = UiProvider();
  final _authProvider = AuthProvider();

  @override
  void initState() {
    super.initState();
    _uiProvider.init();
    _authProvider.restoreSession();
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: _uiProvider),
        ChangeNotifierProvider.value(value: _authProvider),
        ChangeNotifierProvider(create: (_) => MarketplaceProvider()),
        ChangeNotifierProvider(create: (_) => YellowTagProvider()),
        ChangeNotifierProvider(create: (_) => SmartFridgeProvider()),
      ],
      child: Consumer<UiProvider>(
        builder: (context, ui, _) {
          return MaterialApp(
            title: 'HarvestLoop',
            debugShowCheckedModeBanner: false,
            theme: AppTheme.build(highContrast: ui.highContrast),
            home: const AppShell(),
          );
        },
      ),
    );
  }
}
