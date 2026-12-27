const SCENT_DIRECTIONS = { floral:/rose|floral|jasmine|mogra|morgrra|geranium|lavender|ylang|champa|chamom|gajra|rajnigandha|blossom|flower|bouquet/i, fresh:/fresh|green|aqua|breeze|linen|tea|bamboo|lemongrass|bergamot|mountain/i, woody:/wood|oud|amber|cedar|patchouli|vetiver|sandal|chandan|birch|balsam|leather|musk|tobacco|oak|resin|guggal|loban|havan|myrrh/i, gourmand:/sweet|gourmand|vanilla|coffee|honey|bread|cinnamon|spice|cardamom|gumdrop|pumpkin/i, fruity:/fruit|citrus|orange|bergamot|apple|peach|mango|guava|litchi|kiwi|pineapple|berry|cherry|wine|sangria|frooti/i };

export function matchesScentDirection(product, direction) {
  return direction === 'all' || Boolean(SCENT_DIRECTIONS[direction]?.test(`${product.name} ${product.description || ''}`));
}

export function scentDirections(product) {
  return Object.keys(SCENT_DIRECTIONS).filter(direction => matchesScentDirection(product, direction));
}
