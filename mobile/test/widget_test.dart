import 'package:flutter_test/flutter_test.dart';
import 'package:harvest_loop_mobile/models/listing_model.dart';
import 'package:harvest_loop_mobile/widgets/status_badge.dart';

void main() {
  test('SurplusListingModel parses Django serializer payload accurately', () {
    final model = SurplusListingModel.fromJson({
      'id': 1,
      'donor': 2,
      'donor_name': 'Artisan Crust Bakery & Cafe',
      'donor_role': 'retailer',
      'donor_verified': true,
      'title': 'Evening Bakery Magic Bag',
      'description': 'Sourdough and croissants',
      'category': 'bakery',
      'module_source': 'yellow_tag',
      'is_bundle': true,
      'total_quantity': 4.0,
      'remaining_quantity': 3.0,
      'unit': 'bundles',
      'unit_weight_kg': 1.2,
      'collection_deadline': '2030-01-01T18:00:00Z',
      'neighborhood': 'JP Nagar 2nd Phase',
      'pickup_address': 'JP Nagar 2nd Phase (masked)',
      'coordinates_masked': true,
      'route': 'sale_or_donation',
      'donation_eligible': true,
      'pre_discount_value': '450.00',
      'sale_price': '149.00',
      'discount_percent': 67,
      'allergens': 'Wheat, Dairy',
      'storage_notes': 'Ambient dry pack',
      'platform_status': 'active',
      'food_status': 'edible',
      'pause_reason': '',
      'distance_km': 0.23,
      'remaining_minutes': 180,
      'ranking_score': 0.9123,
      'within_geofence': true,
      'recent_events': [],
    });

    expect(model.salePrice, 149.0);
    expect(model.preDiscountValue, 450.0);
    expect(model.discountPercent, 67);
    expect(model.coordinatesMasked, isTrue);
    expect(StatusBadge.variantFor(model.moduleSource), BadgeVariant.yellow);
  });
}
