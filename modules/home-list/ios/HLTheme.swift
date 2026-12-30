import UIKit

/**
 Constantes visuelles de la liste native du home.

 Chaque valeur est reprise TELLE QUELLE des styles React Native d'origine
 (dossier `designs/item`, `MerchantHeader`, `HeroBanner`, `src/theme`) : le rendu
 natif doit etre identique au pixel pres. Modifier ici = modifier le design.
 */
enum HLColor {
  static func hex(_ value: String) -> UIColor {
    var s = value.trimmingCharacters(in: .whitespaces)
    if s.hasPrefix("#") { s.removeFirst() }
    var n: UInt64 = 0
    Scanner(string: s).scanHexInt64(&n)
    if s.count == 8 {
      return UIColor(
        red: CGFloat((n >> 24) & 0xff) / 255,
        green: CGFloat((n >> 16) & 0xff) / 255,
        blue: CGFloat((n >> 8) & 0xff) / 255,
        alpha: CGFloat(n & 0xff) / 255
      )
    }
    return UIColor(
      red: CGFloat((n >> 16) & 0xff) / 255,
      green: CGFloat((n >> 8) & 0xff) / 255,
      blue: CGFloat(n & 0xff) / 255,
      alpha: 1
    )
  }

  static func rgba(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ a: CGFloat) -> UIColor {
    UIColor(red: r / 255, green: g / 255, blue: b / 255, alpha: a)
  }

  static let accent = hex("#e8440a")
  /** `Theme.colors.primary` (puces actives, rafraichissement). */
  static let primary = hex("#ec4913")
  static let dark = hex("#1C1C1E")
  static let gray100 = hex("#F2F2F7")
  static let green = hex("#00b894")
  static let starYellow = hex("#f5a623")
  static let skeletonBase = hex("#e6eaef")
  static let skeletonHighlight = hex("#f4f7fa")
  static let bannerBackground = hex("#eef1f5")
  static let dot = hex("#d8d2ce")
  static let chip = hex("#f2f2f2")
  static let chipText = hex("#555555")
  static let metaText = hex("#444444")
  static let metaMuted = hex("#999999")
  static let metaTitle = hex("#111111")
  static let v4Background = hex("#fdeded")
  static let v4TimeText = hex("#8a8a8a")
  static let deliveryLabel = hex("#000000e1")
  /** `DS.muted` : distance de la boutique apres « Ouvert ». */
  static let muted = hex("#6C6C70")
}

/** Graisses RN → UIKit : 900 black, 800 heavy, 700/bold bold, 600 semibold. */
enum HLFont {
  /** Renseigne par la prop `fonts` : nom PostScript par graisse, sinon systeme. */
  static var names: [UIFont.Weight: String?] = [:]

  private static func font(_ size: CGFloat, _ weight: UIFont.Weight) -> UIFont {
    if let name = names[weight] ?? nil, let f = UIFont(name: name, size: size) { return f }
    return .systemFont(ofSize: size, weight: weight)
  }

  static func w900(_ size: CGFloat) -> UIFont { font(size, .black) }
  static func w800(_ size: CGFloat) -> UIFont { font(size, .heavy) }
  static func w700(_ size: CGFloat) -> UIFont { font(size, .bold) }
  static func w600(_ size: CGFloat) -> UIFont { font(size, .semibold) }
}

/** Gabarit d'une carte menu, par variante de design (cf. `SKELETON_SIZES`). */
struct HLCardSize {
  let width: CGFloat
  let height: CGFloat
  let radius: CGFloat
}

/**
 Rangee GRILLE (home filtre par categorie) : pas d'en-tete boutique, cartes V7
 (taille V7) en liste horizontale. Le JS regroupe les plats par N, N calcule
 sur la largeur d'ecran pour que la derniere carte depasse (on defile pour la voir).
 */
let HLGrid = 8

/** Style visuel d'une carte : la grille reprend le V7. */
func hlCardStyle(_ type: Int) -> Int { type == HLGrid ? 7 : type }

enum HLLayout {
  /** Cycle des designs de rangee (`utils/designCycle.ts`). */
  static let designCycle = [7, 4, 5]

  static func design(forPosition position: Int) -> Int {
    designCycle[((position % 6) + 6) % 6 % designCycle.count]
  }

  static func card(_ design: Int) -> HLCardSize {
    switch design {
    case 4: return HLCardSize(width: 240, height: 240, radius: 16)
    case 5: return HLCardSize(width: 200, height: 250, radius: 16)
    default: return HLCardSize(width: 150, height: 190, radius: 12)
    }
  }

  /** Ecart entre deux cartes (`marginRight: 8`). */
  static let cardGap: CGFloat = 8
  /** `Theme.design.horizontalPadding` : marge laterale de la liste. */
  static var sidePadding: CGFloat = 4

  /** `marginVertical: Theme.spacing.xs` en haut de rangee. */
  static let rowTop: CGFloat = 4
  /** `marginBottom: Theme.design.marginBottom` sous la rangee. */
  static let rowBottom: CGFloat = 20
  /** Diametre du logo de l'en-tete : prop `shopAvatarSize` (changeable par OTA). */
  static var avatarSize: CGFloat = 45
  /** Place minimale des textes de l'en-tete, quand le logo est plus petit. */
  static let headerMinContent: CGFloat = 40
  /** MerchantHeader : paddingVertical 4 + logo (ou textes) + paddingVertical 4. */
  static var headerHeight: CGFloat { max(avatarSize, headerMinContent) + 8 }
  /** `marginBottom: 2` sous le header. */
  static let headerGap: CGFloat = 2
  /** ItemMeta : paddingTop 8 + titre 16 + gap 3 + ligne 16 (+ 1 de marge). */
  static let metaHeight: CGFloat = 44

  static func rowHeight(_ design: Int) -> CGFloat {
    if design == HLGrid { return rowTop + card(design).height + metaHeight + rowBottom }
    return rowTop + headerHeight + headerGap + card(design).height + metaHeight + rowBottom
  }

  /** Banniere : marginTop 4 + diapo 210 + marginBottom 30 (puces dedans). */
  static let bannerTop: CGFloat = 4
  static let bannerSlideHeight: CGFloat = 210
  static let bannerBottom: CGFloat = 30
  static var bannerHeight: CGFloat { bannerTop + bannerSlideHeight + bannerBottom }

  /** Fondu squelette → contenu (`REVEAL_MS`). */
  static let revealDuration: TimeInterval = 0.22
  /** Grille categorie (HLGrid) : attente avant le fondu du squelette. */
  static let gridRevealDelay: TimeInterval = 0.5
  /** Revelation forcee si une image ne repond jamais (`MAX_WAIT_MS`). */
  static let revealMaxWait: TimeInterval = 8
}
