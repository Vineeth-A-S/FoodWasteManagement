class AppConfig {
  /// Default Android emulator alias pointing to host machine's localhost:8000.
  /// Users on a physical device can change this via the Server Settings dialog.
  static const String defaultServerUrl = 'http://10.0.2.2:8000';

  /// Storage keys for SharedPreferences
  static const String authStorageKey = 'hl_auth';
  static const String serverUrlStorageKey = 'hl_server_url';
  static const String lowBandwidthKey = 'hl_low_bandwidth';
  static const String highContrastKey = 'hl_high_contrast';

  /// Default JP Nagar hub coordinates used when browsing unauthenticated
  static const double defaultLat = 12.9063;
  static const double defaultLon = 77.5857;
  static const double defaultRadiusKm = 3.0;
}
