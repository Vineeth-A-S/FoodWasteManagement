import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../config/app_config.dart';
import '../services/api_client.dart';

/// Mirrors web/src/app/uiSlice.js plus navigation & server URL settings.
class UiProvider extends ChangeNotifier {
  bool _lowBandwidth = false;
  bool _highContrast = false;
  int _currentTabIndex = 0;
  String _serverUrl = AppConfig.defaultServerUrl;

  bool get lowBandwidth => _lowBandwidth;
  bool get highContrast => _highContrast;
  int get currentTabIndex => _currentTabIndex;
  String get serverUrl => _serverUrl;

  /// Tabs: 0 Home, 1 Marketplace, 2 Yellow Tag, 3 Smart-Fridge, 4 Pilot Impact
  void setTab(int index) {
    if (_currentTabIndex == index) return;
    _currentTabIndex = index;
    notifyListeners();
  }

  Future<void> init() async {
    await ApiClient.loadServerUrl();
    _serverUrl = ApiClient.serverUrl;
    final prefs = await SharedPreferences.getInstance();
    _lowBandwidth = prefs.getBool(AppConfig.lowBandwidthKey) ?? false;
    _highContrast = prefs.getBool(AppConfig.highContrastKey) ?? false;
    notifyListeners();
  }

  Future<void> toggleLowBandwidth() async {
    _lowBandwidth = !_lowBandwidth;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(AppConfig.lowBandwidthKey, _lowBandwidth);
    notifyListeners();
  }

  Future<void> toggleHighContrast() async {
    _highContrast = !_highContrast;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(AppConfig.highContrastKey, _highContrast);
    notifyListeners();
  }

  Future<void> updateServerUrl(String url) async {
    await ApiClient.setServerUrl(url);
    _serverUrl = ApiClient.serverUrl;
    notifyListeners();
  }
}
