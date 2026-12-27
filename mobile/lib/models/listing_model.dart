class ListingEventModel {
  final int id;
  final String eventType;
  final String actorName;
  final String previousFoodStatus;
  final String newFoodStatus;
  final String previousPlatformStatus;
  final String newPlatformStatus;
  final double quantityDelta;
  final String reason;
  final String createdAt;

  ListingEventModel({
    required this.id,
    required this.eventType,
    required this.actorName,
    required this.previousFoodStatus,
    required this.newFoodStatus,
    required this.previousPlatformStatus,
    required this.newPlatformStatus,
    required this.quantityDelta,
    required this.reason,
    required this.createdAt,
  });

  factory ListingEventModel.fromJson(Map<String, dynamic> json) {
    return ListingEventModel(
      id: (json['id'] as num?)?.toInt() ?? 0,
      eventType: (json['event_type'] ?? '').toString(),
      actorName: (json['actor_name'] ?? 'System').toString(),
      previousFoodStatus: (json['previous_food_status'] ?? '').toString(),
      newFoodStatus: (json['new_food_status'] ?? '').toString(),
      previousPlatformStatus: (json['previous_platform_status'] ?? '').toString(),
      newPlatformStatus: (json['new_platform_status'] ?? '').toString(),
      quantityDelta: (json['quantity_delta'] as num?)?.toDouble() ?? 0.0,
      reason: (json['reason'] ?? '').toString(),
      createdAt: (json['created_at'] ?? '').toString(),
    );
  }
}

class SurplusListingModel {
  final int id;
  final int donor;
  final String donorName;
  final String donorRole;
  final bool donorVerified;
  final String title;
  final String description;
  final String category;
  final String moduleSource;
  final bool isBundle;
  final double totalQuantity;
  final double remainingQuantity;
  final String unit;
  final double unitWeightKg;
  final String collectionDeadline;
  final String? initialDeadline;
  final String neighborhood;
  final String pickupAddress;
  final double? displayLatitude;
  final double? displayLongitude;
  final bool coordinatesMasked;
  final String route;
  final bool donationEligible;
  final double preDiscountValue;
  final double salePrice;
  final int discountPercent;
  final String allergens;
  final String storageNotes;
  final String platformStatus;
  final String foodStatus;
  final String pauseReason;
  final double? distanceKm;
  final int remainingMinutes;
  final double? rankingScore;
  final bool withinGeofence;
  final List<ListingEventModel> recentEvents;

  SurplusListingModel({
    required this.id,
    required this.donor,
    required this.donorName,
    required this.donorRole,
    required this.donorVerified,
    required this.title,
    required this.description,
    required this.category,
    required this.moduleSource,
    required this.isBundle,
    required this.totalQuantity,
    required this.remainingQuantity,
    required this.unit,
    required this.unitWeightKg,
    required this.collectionDeadline,
    this.initialDeadline,
    required this.neighborhood,
    required this.pickupAddress,
    this.displayLatitude,
    this.displayLongitude,
    required this.coordinatesMasked,
    required this.route,
    required this.donationEligible,
    required this.preDiscountValue,
    required this.salePrice,
    required this.discountPercent,
    required this.allergens,
    required this.storageNotes,
    required this.platformStatus,
    required this.foodStatus,
    required this.pauseReason,
    this.distanceKm,
    required this.remainingMinutes,
    this.rankingScore,
    required this.withinGeofence,
    required this.recentEvents,
  });

  static double _toDouble(dynamic value, [double fallback = 0.0]) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '') ?? fallback;
  }

  factory SurplusListingModel.fromJson(Map<String, dynamic> json) {
    return SurplusListingModel(
      id: (json['id'] as num).toInt(),
      donor: (json['donor'] as num?)?.toInt() ?? 0,
      donorName: (json['donor_name'] ?? '').toString(),
      donorRole: (json['donor_role'] ?? '').toString(),
      donorVerified: json['donor_verified'] == true,
      title: (json['title'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      category: (json['category'] ?? '').toString(),
      moduleSource: (json['module_source'] ?? 'marketplace').toString(),
      isBundle: json['is_bundle'] == true,
      totalQuantity: _toDouble(json['total_quantity'], 1.0),
      remainingQuantity: _toDouble(json['remaining_quantity'], 0.0),
      unit: (json['unit'] ?? 'bundles').toString(),
      unitWeightKg: _toDouble(json['unit_weight_kg'], 1.0),
      collectionDeadline: (json['collection_deadline'] ?? '').toString(),
      initialDeadline: json['initial_deadline']?.toString(),
      neighborhood: (json['neighborhood'] ?? '').toString(),
      pickupAddress: (json['pickup_address'] ?? '').toString(),
      displayLatitude: (json['display_latitude'] as num?)?.toDouble(),
      displayLongitude: (json['display_longitude'] as num?)?.toDouble(),
      coordinatesMasked: json['coordinates_masked'] != false,
      route: (json['route'] ?? 'sale_or_donation').toString(),
      donationEligible: json['donation_eligible'] == true,
      preDiscountValue: _toDouble(json['pre_discount_value']),
      salePrice: _toDouble(json['sale_price']),
      discountPercent: (json['discount_percent'] as num?)?.toInt() ?? 0,
      allergens: (json['allergens'] ?? '').toString(),
      storageNotes: (json['storage_notes'] ?? '').toString(),
      platformStatus: (json['platform_status'] ?? 'active').toString(),
      foodStatus: (json['food_status'] ?? 'edible').toString(),
      pauseReason: (json['pause_reason'] ?? '').toString(),
      distanceKm: (json['distance_km'] as num?)?.toDouble(),
      remainingMinutes: (json['remaining_minutes'] as num?)?.toInt() ?? 0,
      rankingScore: (json['ranking_score'] as num?)?.toDouble(),
      withinGeofence: json['within_geofence'] != false,
      recentEvents: (json['recent_events'] as List<dynamic>?)
              ?.map((e) => ListingEventModel.fromJson(e as Map<String, dynamic>))
              .toList() ??
          const [],
    );
  }
}
