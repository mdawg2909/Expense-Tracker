# Your own receipt photos

Add real photos here to score the reader on them.

1. Save the photo as `<name>.jpg` (or `.png`), for example `tesco-2026-12-20.jpg`.
2. Next to it, save `<name>.json` with what is really on the receipt, food lines only:

```json
[
  { "foodId": "chicken-breast", "grams": 1000, "quantity": 1000, "unit": "g" },
  { "foodId": "eggs", "grams": null, "quantity": 12, "unit": "each" },
  { "foodId": "milk-semi", "grams": 2272, "quantity": 2272, "unit": "ml" }
]
```

`foodId` is an id from `shared/foods.ts`. Leave out household items and food the app doesn't track.
For millilitres, put the same number in `grams` and `quantity`.

3. Run `npm run eval -- --real`.

Photos in this folder stay on your computer unless you commit them. Crop out card numbers first if you do.
