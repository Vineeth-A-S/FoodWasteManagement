import 'package:flutter/foundation.dart';

import '../config/app_config.dart';
import '../models/alert_model.dart';
import '../models/impact_model.dart';
import '../models/listing_model.dart';
import '../models/reservation_model.dart';
import '../services/api_client.dart';

/// Mirrors web/src/features/marketplace/marketplaceSlice.js.
class MarketplaceProvider extends ChangeNotifier {
  List<SurplusListingModel> _listings = [];
  List<ReservationModel> _reservations = [];
  List<AlertNotificationModel> _alerts = [];
  ImpactMetricsModel? _impact;

  double radiusKm = AppConfig.defaultRadiusKm;
  String category = '';
  String route = '';
  String moduleSource = '';
  double alpha = 0.45;
  double beta = 0.35;
  double gamma = 0.20;

  bool _loading = false;
  bool _loadingImpact = false;
  String? _error;
  String? _toast;

  List<SurplusListingModel> get listings => _listings;
  List<ReservationModel> get reservations => _reservations;
  List<AlertNotificationModel> get alerts => _alerts;
  ImpactMetricsModel? get impact => _impact;
  bool get loading => _loading;
  bool get loadingImpact => _loadingImpact;
  String? get error => _error;
  String? get toast => _toast;

  int get unacknowledgedAlertCount =>
      _alerts.where((a) => !a.acknowledged).length;

  void clearMessages() {
    _error = null;
    _toast = null;
    notifyListeners();
  }

  void updateFilters({
    double? radiusKm,
    String? category,
    String? route,
    String? moduleSource,
    double? alpha,
    double? beta,
    double? gamma,
  }) {
    if (radiusKm != null) this.radiusKm = radiusKm;
    if (category != null) this.category = category;
    if (route != null) this.route = route;
    if (moduleSource != null) this.moduleSource = moduleSource;
    if (alpha != null) this.alpha = alpha;
    if (beta != null) this.beta = beta;
    if (gamma != null) this.gamma = gamma;
    notifyListeners();
  }

  Future<void> fetchListings({double? lat, double? lon}) async {
    _loading = true;
    _error = null;
    notifyListeners();

    final params = <String, String>{
      'radius_km': radiusKm.toString(),
      'alpha': alpha.toStringAsFixed(2),
      'beta': beta.toStringAsFixed(2),
      'gamma': gamma.toStringAsFixed(2),
      'lat': (lat ?? AppConfig.defaultLat).toString(),
      'lon': (lon ?? AppConfig.defaultLon).toString(),
    };
    if (category.isNotEmpty) params['category'] = category;
    if (route.isNotEmpty) params['route'] = route;
    if (moduleSource.isNotEmpty) params['module_source'] = moduleSource;

    final query = Uri(queryParameters: params).query;
    try {
      final data = await ApiClient.request('/marketplace/listings/?$query');
      if (data is List) {
        _listings = data
            .map((e) => SurplusListingModel.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    } catch (e) {
      _error = e.toString();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<bool> reserveListing({
    required int listingId,
    required double quantity,
    required String claimRoute,
  }) async {
    _error = null;
    try {
      final data = await ApiClient.request(
        '/marketplace/listings/$listingId/reserve/',
        method: 'POST',
        body: {'quantity': quantity, 'claim_route': claimRoute},
      ) as Map<String, dynamic>;
      final created = ReservationModel.fromJson(data);
      _reservations.insert(0, created);
      _toast =
          'Reserved! Your pickup code is ${created.pickupCode}. Address unlocked in My Pickups.';
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<void> fetchReservations({String scope = 'all'}) async {
    try {
      final data =
          await ApiClient.request('/marketplace/reservations/?scope=$scope');
      if (data is List) {
        _reservations = data
            .map((e) => ReservationModel.fromJson(e as Map<String, dynamic>))
            .toList();
        notifyListeners();
      }
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<bool> confirmReservation({
    required int reservationId,
    bool packagingOk = true,
    String handoverNotes = '',
  }) async {
    _error = null;
    try {
      final data = await ApiClient.request(
        '/marketplace/reservations/$reservationId/confirm/',
        method: 'POST',
        body: {
          'packaging_ok': packagingOk,
          'handover_notes': handoverNotes,
        },
      ) as Map<String, dynamic>;
      final updated = ReservationModel.fromJson(data);
      _reservations =
          _reservations.map((r) => r.id == updated.id ? updated : r).toList();
      _toast = updated.status == 'collected'
          ? 'Thanks! ${updated.confirmedWeightKg} kg of food saved.'
          : 'Thanks for reporting — we paused this listing to keep everyone safe.';
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> cancelReservation({
    required int reservationId,
    String reason = '',
  }) async {
    _error = null;
    try {
      final data = await ApiClient.request(
        '/marketplace/reservations/$reservationId/cancel/',
        method: 'POST',
        body: {'reason': reason},
      ) as Map<String, dynamic>;
      final updated = ReservationModel.fromJson(data);
      _reservations =
          _reservations.map((r) => r.id == updated.id ? updated : r).toList();
      _toast = (updated.returnedToPool == true)
          ? 'Pickup cancelled — made available to neighbors again.'
          : 'Pickup cancelled (too close to pickup time to relist).';
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<void> fetchImpactMetrics() async {
    _loadingImpact = true;
    notifyListeners();
    try {
      final data =
          await ApiClient.request('/marketplace/impact/') as Map<String, dynamic>;
      _impact = ImpactMetricsModel.fromJson(data);
    } catch (e) {
      _error = e.toString();
    } finally {
      _loadingImpact = false;
      notifyListeners();
    }
  }

  Future<void> fetchAlerts() async {
    try {
      final data = await ApiClient.request('/marketplace/alerts/');
      if (data is List) {
        _alerts = data
            .map((e) =>
                AlertNotificationModel.fromJson(e as Map<String, dynamic>))
            .toList();
        notifyListeners();
      }
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<void> acknowledgeAlert(int alertId) async {
    try {
      final data = await ApiClient.request(
        '/marketplace/alerts/$alertId/acknowledge/',
        method: 'POST',
      ) as Map<String, dynamic>;
      final updated = AlertNotificationModel.fromJson(data);
      _alerts = _alerts.map((a) => a.id == updated.id ? updated : a).toList();
      notifyListeners();
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  void clearUserSessionData() {
    _reservations = [];
    _alerts = [];
    notifyListeners();
  }
}
