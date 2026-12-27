/// Plain-language display helpers so everyday users never see raw API keys or jargon.
class FriendlyLabels {
  static const Map<String, String> roleLabels = {
    'retailer': 'Local Shop',
    'household': 'Home',
    'consumer': 'Shopper',
    'ngo': 'Charity / NGO',
    'admin': 'Community Team',
  };

  static const Map<String, String> categoryLabels = {
    'bakery': 'Bakery',
    'prepared_food': 'Cooked Meals',
    'produce': 'Fruits & Veggies',
    'dairy': 'Dairy & Chilled',
    'packaged': 'Pantry Items',
    'mixed_bundle': 'Surprise Bag',
  };

  static const Map<String, String> sourceLabels = {
    'yellow_tag': 'Shop Deal',
    'household_surplus': 'From a Neighbor',
    'marketplace': 'Nearby Food',
  };

  static const Map<String, String> storageLabels = {
    'fridge': 'Fridge',
    'freezer': 'Freezer',
    'pantry': 'Pantry',
  };

  static const Map<String, String> statusLabels = {
    'active': 'Available',
    'edible': 'Fresh',
    'collected': 'Picked Up',
    'confirmed': 'Reserved',
    'reserved': 'Fully Booked',
    'paused': 'On Hold',
    'expired': 'Time Ended',
    'damaged': 'Unsafe / Damaged',
    'discarded': 'Tossed',
    'cancelled': 'Cancelled',
    'closed': 'Closed',
    'monitoring': 'Tracking',
    'consumed': 'Eaten',
    'donated': 'Shared Free',
    'accepted': 'Sent',
    'delayed': 'Slow',
    'failed': 'Not Sent',
  };

  static const Map<String, String> eventLabels = {
    'published': 'Listed',
    'paused_missing_safety': 'Held for details',
    'reserved': 'Reserved',
    'cancelled_reservation': 'Cancelled',
    'collected_sale': 'Picked up (Paid)',
    'collected_donation': 'Picked up (Free)',
    'auto_expired': 'Pickup time ended',
    'marked_damaged': 'Flagged unsafe',
    'paused': 'Put on hold',
    'resumed': 'Available again',
  };

  static String role(String raw) => roleLabels[raw] ?? raw;

  static String category(String raw) =>
      categoryLabels[raw] ?? raw.replaceAll('_', ' ');

  static String source(String raw) =>
      sourceLabels[raw] ?? raw.replaceAll('_', ' ');

  static String storage(String raw) =>
      storageLabels[raw] ?? raw.replaceAll('_', ' ');

  static String status(String raw) =>
      statusLabels[raw] ??
      sourceLabels[raw] ??
      categoryLabels[raw] ??
      eventLabels[raw] ??
      raw.replaceAll('_', ' ');

  static String matchLabel(double score) {
    final pct = (score * 100).round();
    if (pct >= 80) return 'Great match';
    if (pct >= 60) return 'Good match';
    return '$pct% match';
  }
}
