import 'dart:async';

import 'package:flutter/material.dart';

import 'status_badge.dart';

/// Mirrors web/src/components/common/CountdownTimer.jsx.
class CountdownTimer extends StatefulWidget {
  final String deadline;

  const CountdownTimer({super.key, required this.deadline});

  @override
  State<CountdownTimer> createState() => _CountdownTimerState();
}

class _CountdownTimerState extends State<CountdownTimer> {
  Timer? _timer;
  DateTime _now = DateTime.now();

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final target = DateTime.tryParse(widget.deadline)?.toLocal();
    if (target == null) return const SizedBox.shrink();

    final diff = target.difference(_now);
    if (diff.isNegative || diff.inSeconds <= 0) {
      return const StatusBadge(
        value: 'expired',
        label: 'Deadline passed',
        icon: Icons.schedule,
        mono: true,
        variantOverride: BadgeVariant.urgent,
      );
    }

    final totalMin = diff.inMinutes;
    final hours = totalMin ~/ 60;
    final mins = totalMin % 60;
    final urgent = totalMin <= 120;

    return StatusBadge(
      value: urgent ? 'urgent' : 'info',
      label: '${hours}h ${mins}m left',
      icon: Icons.schedule,
      mono: true,
      variantOverride: urgent ? BadgeVariant.urgent : BadgeVariant.info,
    );
  }
}
