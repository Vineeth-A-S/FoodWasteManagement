import 'listing_model.dart';

class ListingsSummary {
  final int total;
  final int active;
  final int collected;
  final int expired;
  final int damaged;

  ListingsSummary({
    required this.total,
    required this.active,
    required this.collected,
    required this.expired,
    required this.damaged,
  });

  factory ListingsSummary.fromJson(Map<String, dynamic> json) {
    return ListingsSummary(
      total: (json['total'] as num?)?.toInt() ?? 0,
      active: (json['active'] as num?)?.toInt() ?? 0,
      collected: (json['collected'] as num?)?.toInt() ?? 0,
      expired: (json['expired'] as num?)?.toInt() ?? 0,
      damaged: (json['damaged'] as num?)?.toInt() ?? 0,
    );
  }
}

class ExceptionsSummary {
  final int pausedListings;
  final int cancelledReservations;
  final int unacknowledgedAlerts;

  ExceptionsSummary({
    required this.pausedListings,
    required this.cancelledReservations,
    required this.unacknowledgedAlerts,
  });

  factory ExceptionsSummary.fromJson(Map<String, dynamic> json) {
    return ExceptionsSummary(
      pausedListings: (json['paused_listings'] as num?)?.toInt() ?? 0,
      cancelledReservations: (json['cancelled_reservations'] as num?)?.toInt() ?? 0,
      unacknowledgedAlerts: (json['unacknowledged_alerts'] as num?)?.toInt() ?? 0,
    );
  }
}

class ImpactMetricsModel {
  final double confirmedDiversionKg;
  final double soldDiversionKg;
  final double donatedDiversionKg;
  final String monthlyTargetKgRange;
  final double valueRecoveryPercent;
  final double receivedValueInr;
  final double preDiscountValueInr;
  final double alertLatencyMedianS;
  final double alertLatencyP90S;
  final double alertTargetS;
  final ListingsSummary listingsSummary;
  final ExceptionsSummary exceptions;
  final List<ListingEventModel> recentEvents;

  ImpactMetricsModel({
    required this.confirmedDiversionKg,
    required this.soldDiversionKg,
    required this.donatedDiversionKg,
    required this.monthlyTargetKgRange,
    required this.valueRecoveryPercent,
    required this.receivedValueInr,
    required this.preDiscountValueInr,
    required this.alertLatencyMedianS,
    required this.alertLatencyP90S,
    required this.alertTargetS,
    required this.listingsSummary,
    required this.exceptions,
    required this.recentEvents,
  });

  factory ImpactMetricsModel.fromJson(Map<String, dynamic> json) {
    return ImpactMetricsModel(
      confirmedDiversionKg: (json['confirmed_diversion_kg'] as num?)?.toDouble() ?? 0.0,
      soldDiversionKg: (json['sold_diversion_kg'] as num?)?.toDouble() ?? 0.0,
      donatedDiversionKg: (json['donated_diversion_kg'] as num?)?.toDouble() ?? 0.0,
      monthlyTargetKgRange: (json['monthly_target_kg_range'] ?? '50-100 kg/hub').toString(),
      valueRecoveryPercent: (json['value_recovery_percent'] as num?)?.toDouble() ?? 0.0,
      receivedValueInr: (json['received_value_inr'] as num?)?.toDouble() ?? 0.0,
      preDiscountValueInr: (json['pre_discount_value_inr'] as num?)?.toDouble() ?? 0.0,
      alertLatencyMedianS: (json['alert_latency_median_s'] as num?)?.toDouble() ?? 0.0,
      alertLatencyP90S: (json['alert_latency_p90_s'] as num?)?.toDouble() ?? 0.0,
      alertTargetS: (json['alert_target_s'] as num?)?.toDouble() ?? 30.0,
      listingsSummary: ListingsSummary.fromJson(
        (json['listings_summary'] as Map<String, dynamic>?) ?? const {},
      ),
      exceptions: ExceptionsSummary.fromJson(
        (json['exceptions'] as Map<String, dynamic>?) ?? const {},
      ),
      recentEvents: (json['recent_events'] as List<dynamic>?)
              ?.map((e) => ListingEventModel.fromJson(e as Map<String, dynamic>))
              .toList() ??
          const [],
    );
  }
}
