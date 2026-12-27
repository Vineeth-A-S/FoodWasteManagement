import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Design tokens mirroring web/src/styles/index.css exactly.
class HarvestPalette {
  final Color bg;
  final Color surface;
  final Color surfaceAlt;
  final Color border;
  final Color text;
  final Color textMuted;
  final Color primary;
  final Color primaryHover;
  final Color primarySoft;
  final Color yellowTag;
  final Color yellowTagInk;
  final Color yellowTagSoft;
  final Color yellowTagBorder;
  final Color urgent;
  final Color urgentSoft;
  final Color urgentBorder;
  final Color success;
  final Color successSoft;
  final Color successBorder;
  final Color info;
  final Color infoSoft;
  final Color infoBorder;
  final bool hasShadow;

  const HarvestPalette({
    required this.bg,
    required this.surface,
    required this.surfaceAlt,
    required this.border,
    required this.text,
    required this.textMuted,
    required this.primary,
    required this.primaryHover,
    required this.primarySoft,
    required this.yellowTag,
    required this.yellowTagInk,
    required this.yellowTagSoft,
    required this.yellowTagBorder,
    required this.urgent,
    required this.urgentSoft,
    required this.urgentBorder,
    required this.success,
    required this.successSoft,
    required this.successBorder,
    required this.info,
    required this.infoSoft,
    required this.infoBorder,
    required this.hasShadow,
  });

  static const HarvestPalette light = HarvestPalette(
    bg: Color(0xFFF6F4EC),
    surface: Color(0xFFFFFFFF),
    surfaceAlt: Color(0xFFEEF2EA),
    border: Color(0xFFD5DFD0),
    text: Color(0xFF162419),
    textMuted: Color(0xFF506154),
    primary: Color(0xFF1B4332),
    primaryHover: Color(0xFF2D6A4F),
    primarySoft: Color(0xFFE2EFE7),
    yellowTag: Color(0xFFF4C430),
    yellowTagInk: Color(0xFF473200),
    yellowTagSoft: Color(0xFFFFF5CC),
    yellowTagBorder: Color(0xFFEFD06B),
    urgent: Color(0xFFC84B31),
    urgentSoft: Color(0xFFFDEBE7),
    urgentBorder: Color(0xFFF3BEB2),
    success: Color(0xFF2D6A4F),
    successSoft: Color(0xFFE6F4EA),
    successBorder: Color(0xFFB5DFC2),
    info: Color(0xFF1D4E89),
    infoSoft: Color(0xFFE7F0FA),
    infoBorder: Color(0xFFB7D2F2),
    hasShadow: true,
  );

  static const HarvestPalette highContrast = HarvestPalette(
    bg: Color(0xFFFFFFFF),
    surface: Color(0xFFFFFFFF),
    surfaceAlt: Color(0xFFF0F0F0),
    border: Color(0xFF111111),
    text: Color(0xFF000000),
    textMuted: Color(0xFF222222),
    primary: Color(0xFF003D1F),
    primaryHover: Color(0xFF00582C),
    primarySoft: Color(0xFFE0ECE5),
    yellowTag: Color(0xFFFFD000),
    yellowTagInk: Color(0xFF000000),
    yellowTagSoft: Color(0xFFFFF3B0),
    yellowTagBorder: Color(0xFF111111),
    urgent: Color(0xFFB00020),
    urgentSoft: Color(0xFFFFE5E8),
    urgentBorder: Color(0xFF111111),
    success: Color(0xFF003D1F),
    successSoft: Color(0xFFE0F2E9),
    successBorder: Color(0xFF111111),
    info: Color(0xFF0D3B66),
    infoSoft: Color(0xFFE3EEF8),
    infoBorder: Color(0xFF111111),
    hasShadow: false,
  );

  static HarvestPalette of(BuildContext context) {
    final ext = Theme.of(context).extension<HarvestThemeExtension>();
    return ext?.palette ?? light;
  }
}

class HarvestThemeExtension extends ThemeExtension<HarvestThemeExtension> {
  final HarvestPalette palette;

  const HarvestThemeExtension(this.palette);

  @override
  HarvestThemeExtension copyWith({HarvestPalette? palette}) {
    return HarvestThemeExtension(palette ?? this.palette);
  }

  @override
  HarvestThemeExtension lerp(
      ThemeExtension<HarvestThemeExtension>? other, double t) {
    if (other is! HarvestThemeExtension) return this;
    return t < 0.5 ? this : other;
  }
}

class AppTheme {
  static TextStyle displayFont({
    double size = 22,
    FontWeight weight = FontWeight.w700,
    Color? color,
    double height = 1.2,
  }) {
    return GoogleFonts.fraunces(
      fontSize: size,
      fontWeight: weight,
      color: color,
      height: height,
      letterSpacing: -0.3,
    );
  }

  static TextStyle monoFont({
    double size = 12,
    FontWeight weight = FontWeight.w600,
    Color? color,
  }) {
    return GoogleFonts.jetBrainsMono(
      fontSize: size,
      fontWeight: weight,
      color: color,
    );
  }

  static ThemeData build({required bool highContrast}) {
    final p = highContrast ? HarvestPalette.highContrast : HarvestPalette.light;
    final baseText = GoogleFonts.plusJakartaSansTextTheme().apply(
      bodyColor: p.text,
      displayColor: p.text,
    );

    return ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: p.bg,
      colorScheme: ColorScheme.light(
        primary: p.primary,
        onPrimary: Colors.white,
        secondary: p.yellowTag,
        onSecondary: p.yellowTagInk,
        surface: p.surface,
        onSurface: p.text,
        error: p.urgent,
        onError: Colors.white,
        outline: p.border,
      ),
      textTheme: baseText.copyWith(
        headlineLarge: displayFont(size: 28, color: p.text),
        headlineMedium: displayFont(size: 22, color: p.text),
        headlineSmall: displayFont(size: 18, color: p.text),
        titleLarge: displayFont(size: 17, color: p.text),
        titleMedium: displayFont(size: 15, weight: FontWeight.w600, color: p.text),
        bodyMedium: baseText.bodyMedium?.copyWith(fontSize: 14, color: p.text, height: 1.45),
        bodySmall: baseText.bodySmall?.copyWith(fontSize: 12.5, color: p.textMuted),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: p.surface.withOpacity(0.96),
        foregroundColor: p.text,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        shape: Border(bottom: BorderSide(color: p.border, width: 1)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: p.surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: p.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: p.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: p.primary, width: 2),
        ),
        labelStyle: TextStyle(color: p.textMuted, fontWeight: FontWeight.w600, fontSize: 13),
      ),
      cardTheme: CardTheme(
        color: p.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: p.border),
        ),
      ),
      dividerTheme: DividerThemeData(color: p.border, thickness: 1, space: 1),
      extensions: [HarvestThemeExtension(p)],
    );
  }
}

/// Helper container matching `.card` and `.card-yellow` from the web stylesheet.
class HarvestCard extends StatelessWidget {
  final Widget child;
  final bool yellowAccent;
  final bool flat;
  final Color? backgroundColor;
  final Color? leftAccentColor;
  final EdgeInsetsGeometry padding;

  const HarvestCard({
    super.key,
    required this.child,
    this.yellowAccent = false,
    this.flat = false,
    this.backgroundColor,
    this.leftAccentColor,
    this.padding = const EdgeInsets.all(16),
  });

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    return Container(
      decoration: BoxDecoration(
        color: backgroundColor ?? p.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border(
          top: BorderSide(
            color: yellowAccent ? p.yellowTag : p.border,
            width: yellowAccent ? 5 : 1,
          ),
          left: BorderSide(
            color: leftAccentColor ?? p.border,
            width: leftAccentColor != null ? 5 : 1,
          ),
          right: BorderSide(color: p.border, width: 1),
          bottom: BorderSide(color: p.border, width: 1),
        ),
        boxShadow: (!flat && p.hasShadow)
            ? const [
                BoxShadow(
                  color: Color(0x0F162419),
                  blurRadius: 16,
                  offset: Offset(0, 6),
                ),
              ]
            : null,
      ),
      child: Padding(
        padding: padding,
        child: child,
      ),
    );
  }
}
