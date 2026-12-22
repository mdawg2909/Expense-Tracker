/**
 * A hand-written catalogue of what UK shoppers buy, as till lines print it.
 * Names are written from how receipts look, not from the app's own
 * abbreviation list, so the test set measures the parser rather than echoes it.
 */

export type Pack =
  | { kind: "weight"; grams: number; label: string } // "1KG", "500G", "4X145G"
  | { kind: "volume"; ml: number; label: string } // "2.272L", "4PT"
  | { kind: "count"; n: number; label: string } // "12", "6PK"
  | { kind: "single" } // one of it, no size printed
  | { kind: "loose"; min: number; max: number; perKg: number }; // weighed at the till

export interface Product {
  foodId: string | null; // null: not a food the app tracks (household, snacks)
  names: string[]; // ways tills print it, without the size
  packs: Pack[];
  price: [number, number]; // £ range
}

const w = (grams: number, label: string): Pack => ({ kind: "weight", grams, label });
const v = (ml: number, label: string): Pack => ({ kind: "volume", ml, label });
const c = (n: number, label: string): Pack => ({ kind: "count", n, label });
const one: Pack = { kind: "single" };
const loose = (min: number, max: number, perKg: number): Pack => ({ kind: "loose", min, max, perKg });

export const PRODUCTS: Product[] = [
  // Meat and fish
  { foodId: "chicken-breast", names: ["CHICKEN BREAST FILLETS", "BRIT CHKN BRST FLLTS", "CHICKEN BRST FILLET", "CHKN BREAST FILLETS", "Chicken Breast Fillets"], packs: [w(1000, "1KG"), w(650, "650G"), w(300, "300G"), w(500, "500G")], price: [2.5, 7] },
  { foodId: "chicken-thigh", names: ["CHICKEN THIGH FILLETS", "BONELESS CHKN THIGHS", "CHKN THIGH FLLTS", "Chicken Thigh Fillets"], packs: [w(500, "500G"), w(1000, "1KG")], price: [2.5, 5] },
  { foodId: "beef-mince-5", names: ["5% FAT BEEF MINCE", "LEAN BEEF MINCE 5%", "BEEF MINCE 5% FAT", "BRIT LEAN BF MINCE 5%", "Beef Steak Mince 5%"], packs: [w(500, "500G"), w(750, "750G"), w(250, "250G")], price: [2, 5] },
  { foodId: "turkey-mince", names: ["TURKEY BREAST MINCE", "TURKEY MINCE 2%", "TRKY BREAST MINCE", "Turkey Breast Mince"], packs: [w(500, "500G")], price: [2.5, 4] },
  { foodId: "salmon", names: ["SALMON FILLETS", "SCOT SALMON FLLTS X2", "SKIN ON SALMON FLT", "Salmon Fillets"], packs: [w(240, "240G"), w(260, "260G"), w(480, "480G")], price: [3, 7] },
  { foodId: "cod", names: ["COD FILLETS", "SKINLESS COD FLLTS", "Cod Loins"], packs: [w(280, "280G"), w(400, "400G")], price: [3.5, 6] },
  { foodId: "tuna-water", names: ["TUNA CHUNKS SPRING WATER", "TUNA CHNKS IN SPR WTR", "TUNA STEAK SPRING WTR", "Tuna Chunks in Spring Water"], packs: [w(580, "4X145G"), w(145, "145G"), w(480, "3X160G")], price: [1, 4.5] },
  { foodId: "prawns", names: ["COOKED KING PRAWNS", "KING PRAWNS RAW", "Raw King Prawns"], packs: [w(150, "150G"), w(225, "225G")], price: [2.5, 4.5] },
  { foodId: "eggs", names: ["FREE RANGE EGGS LARGE", "FR RANGE LGE EGGS", "MIXED WEIGHT EGGS", "BRIT FREE RNG EGGS MED", "Free Range Eggs"], packs: [c(12, "12"), c(6, "6"), c(15, "15PK"), c(12, "12PK")], price: [1.2, 3.5] },
  { foodId: "tofu", names: ["FIRM TOFU", "ORGANIC TOFU FIRM", "Tofu Block"], packs: [w(280, "280G"), w(396, "396G")], price: [1.5, 2.5] },

  // Dairy
  { foodId: "milk-semi", names: ["SEMI SKIMMED MILK", "BRIT SEMI SKIM MILK", "SEMI-SKIMMED MILK", "S/SKIMMED MILK", "Semi Skimmed Milk"], packs: [v(2272, "2.272L"), v(2272, "4PT"), v(1136, "2PT"), v(1136, "1.136L"), v(568, "568ML")], price: [0.65, 1.7] },
  { foodId: "greek-yogurt-0", names: ["0% FAT GREEK STYLE YOG", "GREEK STYLE YOGURT 0%", "FAT FREE GRK STYLE YOG", "Greek Style Natural Yogurt 0%"], packs: [w(500, "500G"), w(1000, "1KG"), w(450, "450G")], price: [1, 3] },
  { foodId: "cheddar", names: ["MATURE CHEDDAR", "MATURE CHEDDAR CHEESE", "MAT WHITE CHEDDAR", "EXTRA MATURE CHEDDAR", "Mature Cheddar"], packs: [w(400, "400G"), w(350, "350G"), w(200, "200G")], price: [2, 4] },
  { foodId: "cottage-cheese", names: ["COTTAGE CHEESE", "NATURAL COTTAGE CHEESE", "Cottage Cheese Natural"], packs: [w(300, "300G")], price: [0.9, 1.5] },
  { foodId: "feta", names: ["GREEK FETA", "FETA CHEESE", "Greek Feta PDO"], packs: [w(200, "200G")], price: [1.5, 2.5] },

  // Cupboard
  { foodId: "basmati-rice", names: ["BASMATI RICE", "EASY COOK BASMATI", "BASMATI RCE", "Basmati Rice"], packs: [w(1000, "1KG"), w(500, "500G"), w(2000, "2KG")], price: [1, 4] },
  { foodId: "oats", names: ["PORRIDGE OATS", "ROLLED OATS", "SCOTTISH PORRIDGE OATS", "Porridge Oats"], packs: [w(1000, "1KG"), w(500, "500G")], price: [0.75, 1.8] },
  { foodId: "pasta", names: ["FUSILLI PASTA", "PENNE PASTA", "SPAGHETTI", "Fusilli Pasta"], packs: [w(500, "500G"), w(1000, "1KG")], price: [0.6, 1.5] },
  { foodId: "wholewheat-pasta", names: ["WHOLEWHEAT FUSILLI", "WHOLEWHEAT PENNE", "WHOLEWHT PASTA", "Wholewheat Penne"], packs: [w(500, "500G")], price: [0.7, 1.2] },
  { foodId: "lentils", names: ["RED SPLIT LENTILS", "RED LENTILS", "Red Split Lentils"], packs: [w(500, "500G"), w(1000, "1KG")], price: [0.9, 2] },
  { foodId: "couscous", names: ["COUSCOUS", "PLAIN COUS COUS", "Couscous"], packs: [w(500, "500G")], price: [0.8, 1.3] },
  { foodId: "quinoa", names: ["WHITE QUINOA", "QUINOA", "Quinoa"], packs: [w(300, "300G")], price: [1.8, 2.5] },
  { foodId: "chopped-tomatoes", names: ["CHOPPED TOMATOES", "CHOPPED TOMS", "ITALIAN CHOPPED TOMS", "Chopped Tomatoes"], packs: [w(400, "400G"), w(1600, "4X400G")], price: [0.35, 1.8] },
  { foodId: "kidney-beans", names: ["RED KIDNEY BEANS", "RED KIDNEY BNS IN WTR", "Red Kidney Beans"], packs: [w(400, "400G")], price: [0.35, 0.7] },
  { foodId: "chickpeas", names: ["CHICK PEAS IN WATER", "CHICKPEAS", "Chickpeas in Water"], packs: [w(400, "400G")], price: [0.4, 0.8] },
  { foodId: "wholemeal-bread", names: ["WHOLEMEAL BREAD", "MED SLICED WHOLEMEAL", "THICK WHOLEMEAL LOAF", "Wholemeal Medium Bread"], packs: [w(800, "800G"), w(400, "400G")], price: [0.6, 1.5] },
  { foodId: "tortilla-wraps", names: ["PLAIN TORTILLA WRAPS", "TORTILLA WRAPS", "Plain Tortilla Wraps"], packs: [c(8, "8"), c(8, "8PK")], price: [0.8, 1.6] },
  { foodId: "peanut-butter", names: ["SMOOTH PEANUT BUTTER", "CRUNCHY PEANUT BUTTER", "Smooth Peanut Butter"], packs: [w(340, "340G"), w(1000, "1KG")], price: [1, 3] },
  { foodId: "honey", names: ["CLEAR HONEY", "SQUEEZY HONEY", "Clear Honey"], packs: [w(340, "340G")], price: [1, 2.5] },
  { foodId: "soy-sauce", names: ["DARK SOY SAUCE", "LIGHT SOY SAUCE", "Soy Sauce"], packs: [v(150, "150ML"), v(250, "250ML")], price: [0.8, 1.5] },
  { foodId: "olive-oil", names: ["EXTRA VIRGIN OLIVE OIL", "OLIVE OIL", "Olive Oil"], packs: [v(500, "500ML"), v(1000, "1L")], price: [3, 7] },
  { foodId: "butter", names: ["SALTED BUTTER", "BRIT BUTTER SALTED", "Salted Butter"], packs: [w(250, "250G")], price: [1.8, 2.5] },

  // Fresh produce
  { foodId: "sweet-potato", names: ["SWEET POTATOES", "SWEET POTATO", "Sweet Potatoes"], packs: [w(1000, "1KG"), loose(0.3, 1.2, 1.3)], price: [0.8, 1.5] },
  { foodId: "potatoes", names: ["WHITE POTATOES", "MARIS PIPER POTATOES", "BAKING POTATOES", "Maris Piper Potatoes"], packs: [w(2500, "2.5KG"), w(2000, "2KG")], price: [1, 2] },
  { foodId: "broccoli", names: ["BROCCOLI", "TENDERSTEM BROCCOLI", "Broccoli"], packs: [w(360, "360G"), w(200, "200G"), loose(0.25, 0.5, 1.2)], price: [0.5, 1.8] },
  { foodId: "spinach", names: ["BABY SPINACH", "SPINACH", "Baby Leaf Spinach"], packs: [w(240, "240G"), w(100, "100G"), w(200, "200G")], price: [0.8, 1.5] },
  { foodId: "red-onion", names: ["RED ONIONS", "BROWN ONIONS", "RED ONION", "Red Onions"], packs: [c(3, "3PK"), w(1000, "1KG"), loose(0.2, 0.6, 1.0)], price: [0.5, 1] },
  { foodId: "red-pepper", names: ["RED PEPPER", "RED PEPPERS", "MIXED PEPPERS", "Red Pepper"], packs: [one, c(3, "3PK")], price: [0.5, 1.6] },
  { foodId: "carrots", names: ["CARROTS", "BRIT CARROTS", "Carrots"], packs: [w(1000, "1KG"), w(500, "500G")], price: [0.4, 0.8] },
  { foodId: "mushrooms", names: ["CLOSED CUP MUSHROOMS", "CHESTNUT MUSHROOMS", "WHITE MUSHROOMS", "Closed Cup Mushrooms"], packs: [w(300, "300G"), w(250, "250G")], price: [0.8, 1.4] },
  { foodId: "tomatoes", names: ["CHERRY TOMATOES", "VINE TOMATOES", "SALAD TOMATOES", "Cherry Tomatoes"], packs: [w(250, "250G"), w(330, "330G"), c(6, "6PK")], price: [0.6, 1.6] },
  { foodId: "peas", names: ["FROZEN GARDEN PEAS", "GARDEN PEAS", "PETITS POIS", "Frozen Garden Peas"], packs: [w(900, "900G"), w(1000, "1KG"), w(750, "750G")], price: [0.9, 1.6] },
  { foodId: "courgette", names: ["COURGETTES", "COURGETTE", "Courgettes"], packs: [c(3, "3PK"), loose(0.2, 0.6, 1.5)], price: [0.5, 1.2] },
  { foodId: "garlic", names: ["GARLIC", "GARLIC BULBS", "Garlic"], packs: [c(4, "4PK"), one], price: [0.3, 0.9] },
  { foodId: "bananas", names: ["BANANAS", "LOOSE BANANAS", "BANANAS LOOSE", "Bananas"], packs: [c(5, "5PK"), loose(0.5, 1.4, 0.8)], price: [0.6, 1.2] },
  { foodId: "apples", names: ["PINK LADY APPLES", "GALA APPLES", "BRAEBURN APPLES", "Gala Apples"], packs: [c(6, "6PK"), c(4, "4PK"), loose(0.4, 1.0, 2.0)], price: [1, 2.5] },
  { foodId: "blueberries", names: ["BLUEBERRIES", "BLUEBERRIES PUNNET", "Blueberries"], packs: [w(150, "150G"), w(300, "300G")], price: [1.5, 3] },
  { foodId: "avocado", names: ["AVOCADO", "RIPE AVOCADOS", "Ripe Avocado"], packs: [one, c(2, "2PK")], price: [0.6, 1.8] },
  { foodId: "lemon", names: ["LEMONS", "UNWAXED LEMONS", "Lemons"], packs: [c(4, "4PK"), one], price: [0.3, 1] },

  // Not food the app tracks
  { foodId: null, names: ["WASHING UP LIQUID", "WASHING UP LIQ", "Washing Up Liquid"], packs: [v(450, "450ML")], price: [0.9, 1.5] },
  { foodId: null, names: ["KITCHEN ROLL", "KITCHEN TOWEL 2 ROLL", "Kitchen Roll"], packs: [c(2, "2PK"), c(4, "4PK")], price: [1.5, 3] },
  { foodId: null, names: ["SHOWER GEL", "MENS SHOWER GEL", "Shower Gel"], packs: [v(250, "250ML")], price: [1, 2.5] },
  { foodId: null, names: ["CARRIER BAG", "BAG FOR LIFE", "Bag For Life"], packs: [one], price: [0.1, 0.6] },
  { foodId: null, names: ["TOILET TISSUE 9 ROLL", "TOILET ROLL 4PK", "Toilet Tissue"], packs: [one], price: [2, 5] },
  { foodId: null, names: ["BIN BAGS 40PK", "SWING BIN LINERS", "Bin Bags"], packs: [one], price: [1, 2.5] },
  { foodId: null, names: ["NON BIO CAPSULES", "LAUNDRY CAPSULES", "Laundry Capsules"], packs: [c(24, "24PK")], price: [3, 6] },
];

export const FOOD_PRODUCTS = PRODUCTS.filter((p) => p.foodId);
export const OTHER_PRODUCTS = PRODUCTS.filter((p) => !p.foodId);
