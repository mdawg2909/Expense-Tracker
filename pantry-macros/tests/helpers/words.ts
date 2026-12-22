/** Shared by the recipe tests: what names each food in a method, and sensible servings. */
// What a cook would read as naming each food. Staples may be named generically.
export const MENTION: Record<string, RegExp> = {
  "chicken-breast": /\bchicken\b/i, "chicken-thigh": /\bchicken\b/i, "beef-mince-5": /\bbeef\b|\bmince\b/i, "beef-mince-10": /\bbeef\b|\bmince\b/i, ham: /\bham\b/i, "white-bread": /\bbread\b|\btoast\b/i, muesli: /(?<!Bircher )\bmuesli\b/i, "baked-beans": /(?<!(green|kidney) )\bbeans\b/i, "turkey-mince": /\bturkey\b|\bmince\b/i,
  salmon: /\bsalmon\b/i, cod: /\bcod\b/i, "tuna-water": /\btuna\b/i, eggs: /\beggs?\b(?! noodles)/i, tofu: /\btofu\b/i, prawns: /\bprawns?\b/i,
  chickpeas: /\bchickpeas?\b/i, "kidney-beans": /\bkidney beans?\b|(?<!green )\bbeans\b/i, lentils: /\blentils?\b/i,
  "greek-yogurt-0": /\byog(h)?urt\b/i, "milk-semi": /(?<!coconut )\bmilk\b/i, cheddar: /\bcheddar\b|(?<!(cottage|soft) )\bcheese\b/i, "cottage-cheese": /\bcottage cheese\b/i, feta: /\bfeta\b/i,
  "basmati-rice": /(?<!cauliflower )\brice\b(?! noodles)/i, oats: /\boats\b/i, "wholewheat-pasta": /\bpasta\b|\bspaghetti\b/i, pasta: /\bpasta\b|\bspaghetti\b/i,
  "sweet-potato": /\bsweet potato(es)?\b/i, potatoes: /(?<!sweet )\bpotato(es)?\b/i, "wholemeal-bread": /\bbread\b|\btoast\b/i, "tortilla-wraps": /\bwraps?\b|(?<!Spanish )\btortillas?\b/i,
  couscous: /\bcouscous\b/i, quinoa: /\bquinoa\b/i,
  broccoli: /\bbroccoli\b/i, spinach: /\bspinach\b/i, "red-onion": /(?<!spring )\bonions?\b/i, "chopped-tomatoes": /\btomato(es)?\b/i, peas: /(?<!rice and )\bpeas\b/i,
  "red-pepper": /(?<!black |cayenne |salt and |lemon )\bpeppers?\b/i, carrots: /\bcarrots?\b/i, mushrooms: /\bmushrooms?\b/i, tomatoes: /\btomato(es)?\b/i, courgette: /\bcourgettes?\b/i, garlic: /\bgarlic\b/i,
  bananas: /\bbananas?\b/i, apples: /\bapples?\b/i, blueberries: /\bblueberr(y|ies)\b/i, avocado: /\bavocados?\b/i, lemon: /\blemons?\b/i,
  "olive-oil": /\boil\b/i, butter: /(?<!peanut )\bbutter\b/i, "peanut-butter": /\bpeanut butter\b/i, honey: /\bhoney\b/i, "soy-sauce": /\bsoy\b/i,
  salt: /\bsalt(ed)?\b|\bseason/i, "black-pepper": /\bblack pepper\b|\bseason/i,
  spices: /\bspices?\b|\bpaprika\b|\bcumin\b|\bchilli (flakes|powder)\b|\bcurry powder\b|\bgaram masala\b|\bturmeric\b|\boregano\b|\bcinnamon\b|\bmixed herbs\b/i,
  "stock-cube": /\bstock\b/i,
  "egg-noodles": /\bnoodles\b/i, "rice-noodles": /\bnoodles\b/i, pitta: /\bpittas?\b/i, naan: /\bnaans?\b/i, mozzarella: /\bmozzarella\b|(?<!(cottage|soft) )\bcheese\b/i, parmesan: /\bparmesan\b/i,
  "cream-cheese-light": /\bsoft cheese\b/i, "coconut-milk-light": /\bcoconut\b/i, cashews: /\bcashews?\b/i, pesto: /\bpesto\b/i, sweetcorn: /\bsweetcorn\b/i,
  "green-beans": /\bgreen beans\b/i, cauliflower: /\bcauliflower\b/i, "butternut-squash": /\bbutternut\b|\bsquash\b/i, lettuce: /\blettuce\b/i, cucumber: /\bcucumbers?\b/i,
  "spring-onions": /\bspring onions?\b/i, ginger: /\bginger\b/i, coriander: /\bcoriander\b/i, lime: /\blimes?\b/i, pineapple: /\bpineapple\b/i,
  "curry-paste": /\bcurry paste\b/i, "mango-chutney": /\bchutney\b/i,
};

/** Sensible raw grams per serving, by food. A slot may go to 0 only where the low end is 0. */
export const RANGE: Record<string, [number, number]> = {
  "chicken-breast": [90, 280], "chicken-thigh": [90, 280], "beef-mince-5": [90, 280], "beef-mince-10": [90, 280], ham: [30, 120], "white-bread": [40, 120], muesli: [40, 100], "baked-beans": [100, 415], "turkey-mince": [90, 280], salmon: [90, 280], cod: [90, 280], prawns: [90, 280],
  "tuna-water": [50, 220], tofu: [80, 280], eggs: [50, 200], chickpeas: [30, 240], "kidney-beans": [30, 240], lentils: [30, 100],
  "greek-yogurt-0": [0, 400], "milk-semi": [0, 400], cheddar: [0, 60], feta: [0, 60], "cottage-cheese": [0, 300],
  "basmati-rice": [40, 130], pasta: [40, 130], "wholewheat-pasta": [40, 130], couscous: [40, 130], quinoa: [40, 130], oats: [30, 100],
  potatoes: [100, 400], "sweet-potato": [100, 400], "wholemeal-bread": [40, 120], "tortilla-wraps": [62, 186],
  broccoli: [40, 250], spinach: [30, 150], peas: [40, 200], "red-pepper": [40, 250], carrots: [40, 250], mushrooms: [40, 250], tomatoes: [40, 250], courgette: [40, 250],
  "chopped-tomatoes": [80, 400], "red-onion": [20, 150], garlic: [3, 15],
  bananas: [0, 150], apples: [0, 180], blueberries: [0, 150], avocado: [0, 150], lemon: [5, 60],
  "olive-oil": [0, 25], butter: [0, 25], "peanut-butter": [0, 40], honey: [0, 25], "soy-sauce": [5, 30],
  salt: [0.5, 3], "black-pepper": [0.1, 1], spices: [0.5, 6], "stock-cube": [2, 10],
  "egg-noodles": [40, 130], "rice-noodles": [40, 130], pitta: [60, 120], naan: [65, 130], mozzarella: [0, 80], parmesan: [0, 25], "cream-cheese-light": [0, 80],
  "coconut-milk-light": [50, 200], cashews: [0, 30], pesto: [0, 30], sweetcorn: [30, 150], "green-beans": [40, 200], cauliflower: [50, 300], "butternut-squash": [80, 300],
  lettuce: [30, 150], cucumber: [40, 150], "spring-onions": [10, 60], ginger: [3, 15], coriander: [2, 15], lime: [5, 40], pineapple: [40, 150], "curry-paste": [10, 40], "mango-chutney": [0, 30],
};

