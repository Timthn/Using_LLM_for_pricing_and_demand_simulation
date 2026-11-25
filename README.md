# Crystal Pricing and Assortment Optimization

IEDA4420 course project on launch pricing for a hypothetical cross-border crystal bracelet store on Shopee Singapore. The project asks whether a demand-based launch price can improve revenue or contribution compared with cost-plus pricing and competitor price matching. It also tests whether adding a second bracelet can improve total contribution.

## Products

| Product | Role | Bead diameter | Estimated finished weight | Supplier quote | Sourcing cost |
| --- | --- | ---: | ---: | ---: | ---: |
| Mozambique Rose Quartz | Launch SKU | 10 mm | 26 g | RMB 0.70/g | RMB 18.20 |
| White Phantom Quartz | Assortment expansion SKU | 12 mm | 39 g | RMB 1.00/g | RMB 39.00 |

Both products are mid-grade (3A–5A), single-strand bracelets with polished round beads and a 16 cm wrist fit. Supplier quotes include stringing. Finished weights are estimates.

## Project inputs

- [Project proposal](IEDA4420_Crystal_Pricing_Proposal_Black.pdf)
- [Product cost workbook](cost%20breakdown/Product%20Cost%20Analysis.xlsx)
- [Competitor price workbook](Competitor%20Analysis/Competitor%20Analysis%20Table/Competitor%20Price%20Analysis.xlsx) and [listing screenshots](Competitor%20Analysis/Competitor%20Screen%20Cap)

## Final analysis flow

1. **Build price benchmarks.** Use supplier quotes, modeled variable costs, and comparable Shopee Singapore listings. The 25% contribution-margin cost-plus benchmarks are **S$15.87** for rose quartz and **S$27.07** for white phantom. The Shopee median listing prices are **S$22.40** and **S$32.05**, respectively.
2. **Estimate standalone demand.** Use supplier-photo product pages and DeepSeek Thinking ON with the same 30 synthetic personas at each price. Fit binary logit and search by cent within the tested range. The rose revenue-maximizing price is **S$27.82**, with modeled revenue **S$14,528.73 per 1,000 qualified visits**, 25.6% above the cost-plus benchmark and 4.3% above the Shopee median benchmark. The rose cost-plus comparison lies S$0.12 below the lowest tested price. The white standalone fit uses **149 valid responses** and estimates a revenue-maximizing price of **S$33.42**. Assigning the one missing response either outcome moves that optimum to **S$31.52–34.80**. [Rose pricing workbook](Optimal%20Pricing%20Analysis/Supplier%20Photo%20Simulation/Revenue%20Optimal%20Pricing%20Comparison.xlsx) · [White standalone demand chart](LLM%20Simulation/Assortment%20Planning/Results%20v4/White%20Standalone%20Pricing/White%20Standalone%20Pricing.png)
3. **Compare assortments and trace customer switching.** Hold rose quartz at **S$27.82** and compare single-product and two-product menus. Each of the 30 personas sees both display orders for each dual menu. Among the five tested menus, **rose S$27.82 + white S$32.05** leads on modeled revenue (**S$27,527.17**) and contribution (**S$10,664.59**) per 1,000 simulated visits. All nine white choices across the 60 paired comparisons came from personas who chose no purchase in the rose-only baseline. White S$33.42 remains a candidate for a future two-product test. [Assortment workbook](LLM%20Simulation/Assortment%20Planning/Results%20v4/Assortment%20and%20Paid%20Traffic%20Scenarios.xlsx) · [Simulated choice chart](LLM%20Simulation/Assortment%20Planning/Results%20v4/Simulated%20Choice%20Shares.png)
4. **Stress-test the winning menu.** Use a 2%, 3.5%, or 5% paid click-to-order calibration on the rose-only baseline and apply the same scaling factor to the winning menu. Test 10% and 15% full-refund rates. An editable CPC assumption replaces the 15% revenue-based ad allowance. At the 2% anchor, 15% refunds and illustrative **S$0.30 CPC**, the winning menu yields **S$668.52 net revenue** and **S$4.70 contribution after ads** per 1,000 paid clicks. Its break-even CPC is **S$0.305**. [Assortment and stress-test chart](LLM%20Simulation/Assortment%20Planning/Results%20v4/Assortment%20and%20Paid%20Traffic.png)

## Interpretation

Purchase choices are synthetic; live store orders are unavailable. The 2% conversion and 15% return inputs are informed by a Taobao accessories practitioner interview. The 10% return rate, alternative conversion rates, and CPC are scenario inputs. The model assumes seller-paid SLS and uses a 24% platform-fee input; selling terms, actual fees, packed weights, and CPC require verification before launch. Paid stress-test contribution excludes fixed overhead and additional costs that have yet to be measured.
