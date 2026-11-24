# Crystal Pricing and Assortment Optimization

IEDA4420 course project on launch pricing for a hypothetical cross-border crystal bracelet store on Shopee Singapore. The project asks whether a demand-based launch price can improve revenue or contribution compared with cost-plus pricing and competitor price matching. It also tests whether adding a second bracelet can improve total contribution.

## Products

| Product | Role | Bead diameter | Estimated finished weight | Supplier quote | Sourcing cost |
| --- | --- | ---: | ---: | ---: | ---: |
| Mozambique Rose Quartz | Launch SKU | 10 mm | 26 g | RMB 0.70/g | RMB 18.20 |
| White Phantom Quartz | Assortment expansion SKU | 12 mm | 39 g | RMB 1.00/g | RMB 39.00 |

Both products are mid-grade (3A–5A), single-strand bracelets with polished round beads and a 16 cm wrist fit. Supplier quotes include stringing. Finished weights are estimates.

## Files

- [Project proposal](IEDA4420_Crystal_Pricing_Proposal_Black.pdf) explains the case, data sources, pricing method, and evaluation plan.
- [Product cost workbook](cost%20breakdown/Product%20Cost%20Analysis.xlsx) has a two-product summary and a detailed cost sheet for each product. Inputs are editable and the totals recalculate. Each detailed sheet lists its assumptions above the table and platform references below it.
- [Competitor price workbook](Competitor%20Analysis/Competitor%20Analysis%20Table/Competitor%20Price%20Analysis.xlsx) records selected-variant prices in their original currency and converts them to RMB. The workbook gives Shopee-only averages separately from the broader rose-quartz comparison that includes Liminéra.
- [Competitor price chart](Competitor%20Analysis/Competitor%20Analysis%20Table/Competitor%20Prices%20RMB.png), [structured observations](Competitor%20Analysis/Competitor%20Analysis%20Data%20Scraping/competitor-observations.json), and [original screenshots](Competitor%20Analysis/Competitor%20Screen%20Cap) document the six comparison listings. Selected variants and prices were transcribed from screenshots.

## Base-case costs

At an illustrative item price of S$20 and one bracelet per order, the total modeled variable cost is **S$13.51 (RMB 69.72)** for rose quartz and **S$17.54 (RMB 90.52)** for white phantom. This includes sourcing, packaging, domestic courier, seller-paid SLS freight, modeled platform fees, and ads. The model uses the 50 g SLS parcel rate for both products. Commission (16%), transaction fees (3%), technical support fees (5%), and ads (15%) are working inputs. Actual platform rates and packed weights should be confirmed before launch. Campaign fees, seller-borne taxes or duties, return losses, and payout fees are set to zero in the base case. Store overhead is outside the per-order model.

## Analysis plan

1. Use comparable Shopee listings and unit costs to define price-matching and cost-plus benchmarks and choose a test price range.
2. Show the same product information to a consistent mix of simulated shopper profiles, with one test price per interaction. Fit binary logistic regression to the synthetic purchase decisions and compare prices at the same modeled exposure. The simulated responses represent a demand scenario.
3. Use the fitted purchase curve and cost workbook to find the revenue-maximizing and contribution-maximizing launch prices. Compare both with the benchmarks within the tested price range.
4. At the recommended rose-quartz price, compare selling it alone with offering both products and a no-purchase option. Estimate whether the second SKU adds contribution after accounting for substitution. Consider multinomial logit if testing several price combinations.

The proposal, competitor analysis, and cost model are available in this repository. The demand simulation, optimal-price results, and assortment evaluation are planned work.
