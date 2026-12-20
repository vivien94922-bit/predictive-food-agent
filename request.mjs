export function parseRequest(text) {
  const budget = text.match(/(?:預算|不超過|以內|上限)\s*(\d{2,4})/) || text.match(/(\d{2,4})\s*元/);
  const query = text.replace(/(?:預算|不超過|以內|上限)\s*\d{2,4}\s*元?/g, "").replace(/\d{2,4}\s*元/g, "").replace(/想吃|想喝|想找|幫我找|幫我|找|附近|午餐|晚餐|早餐|宵夜|[，。！？,\s]/g, "").trim();
  return { query, budget: budget ? Number(budget[1]) : null };
}
export function rankShops(shops, query) {
  const terms = query ? [query] : [];
  return shops.filter(s => !terms.length || terms.some(t => [s.name, ...(s.cuisines || [])].join(" ").includes(t)))
    .sort((a,b)=>(a.distanceKm ?? Infinity)-(b.distanceKm ?? Infinity)).slice(0,3);
}
