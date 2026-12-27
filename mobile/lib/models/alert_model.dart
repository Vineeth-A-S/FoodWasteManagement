class AlertNotificationModel {
  final int id;
  final int listing;
  final String listingTitle;
  final String channel;
  final String deliveryStatus;
  final double distanceKm;
  final double rankingScore;
  final String message;
  final String createdAt;
  final String? acceptedAt;
  final double latencySeconds;
  final bool acknowledged;

  AlertNotificationModel({
    required this.id,
    required this.listing,
    required this.listingTitle,
    required this.channel,
    required this.deliveryStatus,
    required this.distanceKm,
    required this.rankingScore,
    required this.message,
    required this.createdAt,
    this.acceptedAt,
    required this.latencySeconds,
    required this.acknowledged,
  });

  factory AlertNotificationModel.fromJson(Map<String, dynamic> json) {
    return AlertNotificationModel(
      id: (json['id'] as num).toInt(),
      listing: (json['listing'] as num?)?.toInt() ?? 0,
      listingTitle: (json['listing_title'] ?? '').toString(),
      channel: (json['channel'] ?? 'in_app').toString(),
      deliveryStatus: (json['delivery_status'] ?? 'accepted').toString(),
      distanceKm: (json['distance_km'] as num?)?.toDouble() ?? 0.0,
      rankingScore: (json['ranking_score'] as num?)?.toDouble() ?? 0.0,
      message: (json['message'] ?? '').toString(),
      createdAt: (json['created_at'] ?? '').toString(),
      acceptedAt: json['accepted_at']?.toString(),
      latencySeconds: (json['latency_seconds'] as num?)?.toDouble() ?? 0.0,
      acknowledged: json['acknowledged'] == true,
    );
  }
}
