import 'package:flutter/foundation.dart';

import '../models/listing_model.dart';
import '../services/api_client.dart';

/// Mirrors web/src/features/yellowTag/yellowTagSlice.js.
class YellowTagProvider extends ChangeNotifier {
  List<SurplusListingModel> _bundles = [];
  bool _loading = false;
  String? _error;
  String? _toast;

  List<SurplusListingModel> get bundles => _bundles;
  bool get loading => _loading;
  String? get error => _error;
  String? get toast => _toast;

  void clearMessages() {
    _error = null;
    _toast = null;
    notifyListeners();
  }

  Future<void> fetchBundles() async {
    _loading = true;
    notifyListeners();
    try {
      final data = await ApiClient.request(
        '/marketplace/listings/?module_source=yellow_tag&include_closed=true&all_distances=true',
      );
      if (data is List) {
        _bundles = data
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

  Future<bool> publishBundle(Map<String, dynamic> payload) async {
    _error = null;
    _toast = null;
    notifyListeners();
    try {
      final data = await ApiClient.request(
        '/marketplace/listings/',
        method: 'POST',
        body: {
          ...payload,
          'module_source': 'yellow_tag',
          'is_bundle': true,
        },
      ) as Map<String, dynamic>;
      final created = SurplusListingModel.fromJson(data);
      _bundles.insert(0, created);
      _toast = created.platformStatus == 'paused'
          ? 'Saved on hold — add storage instructions to make it live.'
          : 'Your deal is live and neighbors nearby have been notified!';
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<void> pauseBundle({
    required int listingId,
    required String reason,
    bool markDamaged = false,
  }) async {
    _error = null;
    try {
      final data = await ApiClient.request(
        '/marketplace/listings/$listingId/pause/',
        method: 'POST',
        body: {'reason': reason, 'mark_damaged': markDamaged},
      ) as Map<String, dynamic>;
      final updated = SurplusListingModel.fromJson(data);
      _bundles =
          _bundles.map((b) => b.id == updated.id ? updated : b).toList();
      _toast = 'Deal paused and notifications stopped.';
      notifyListeners();
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<void> resumeBundle(int listingId) async {
    _error = null;
    try {
      final data = await ApiClient.request(
        '/marketplace/listings/$listingId/resume/',
        method: 'POST',
      ) as Map<String, dynamic>;
      final updated = SurplusListingModel.fromJson(data);
      _bundles =
          _bundles.map((b) => b.id == updated.id ? updated : b).toList();
      _toast = 'Deal is available again!';
      notifyListeners();
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<void> testExtendDeadline({
    required int listingId,
    required String newDeadlineIso,
  }) async {
    _error = null;
    try {
      await ApiClient.request(
        '/marketplace/listings/$listingId/',
        method: 'PATCH',
        body: {'collection_deadline': newDeadlineIso},
      );
      _toast = 'Deadline updated (within original safety boundary).';
      notifyListeners();
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }
}
