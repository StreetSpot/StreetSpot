/**
 * Claimable vendor seed + types.
 * Current seed: Columbia SC metro from Roaming Hunger + FoodTrucksIn.
 * Architecture is ready for bulk remote lists (city/country/search).
 */

export interface ClaimableVendor {
  id: string
  name: string
  cuisine?: string
  city?: string
  state?: string
  country?: string
  area?: string
  claimed: boolean
  claimStatus?: "UNCLAIMED" | "PENDING_VERIFICATION" | "CLAIMED"
  claimedBy?: string
  claimedAt?: number
  address?: string
  lat?: number
  lng?: number
  isFixedLocation?: boolean
  source?: string
}

export const SEEDED_CLAIMABLE_VENDORS: Omit<
  ClaimableVendor,
  "claimed" | "claimedBy" | "claimedAt"
>[] = [
  // FoodTrucksIn.com – Columbia / Lexington / Irmo / West Columbia
  { id: "seed-carolina-cookin", name: "Carolina Cookin'", cuisine: "Barbeque", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-grumpys-cocina", name: "Grumpy's Cocina", cuisine: "Mexican Hot Dogs", city: "Irmo", state: "SC", country: "US", area: "Irmo, SC" },
  { id: "seed-glory-food-bus", name: "The Glory Food Bus", cuisine: "American, Seafood", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-rb-top-chef", name: "R.B. Top Chef", cuisine: "American", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-twisted-cherry-bomb", name: "Twisted Cherry Bomb", cuisine: "Barbeque", city: "Lexington", state: "SC", country: "US", area: "Lexington, SC" },
  { id: "seed-maui-wowi-lexington", name: "Maui Wowi of Lexington SC", cuisine: "Coffee, Smoothies", city: "Lexington", state: "SC", country: "US", area: "Lexington, SC" },
  { id: "seed-wurst-wagen", name: "The Wurst Wagen", cuisine: "German, Sausages", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-hometown-hot-dogz", name: "Hometown Hot Dogz", cuisine: "Hot Dogs", city: "Lexington", state: "SC", country: "US", area: "Lexington, SC" },
  { id: "seed-euro-bites", name: "Euro Bites Food Truck", cuisine: "Eclectic, Comfort Food", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-sarahs-rockin-kitchen", name: "Sarah's Rockin' Kitchen", cuisine: "Comfort Food", city: "Little Mountain", state: "SC", country: "US", area: "Little Mountain, SC" },
  { id: "seed-scott-bennys", name: "Scott Benny's", cuisine: "American, International", city: "West Columbia", state: "SC", country: "US", area: "West Columbia, SC" },
  { id: "seed-donut-guy", name: "The Donut Guy", cuisine: "Donuts, Desserts", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },

  // Roaming Hunger – Columbia
  { id: "seed-maurices-catering", name: "Maurice's Catering", cuisine: "Catering", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-bessies-bites", name: "Bessie's Bites & Sweet Delights", cuisine: "Desserts", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-kurts-kitchen", name: "Kurt's Kitchen Catering", cuisine: "Catering", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-loads-of-flavour", name: "L.O.A.D.S of Flavour", cuisine: "Southern", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-fleur-de-licious", name: "Fleur de Licious", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-streats", name: "strEATS", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-doko-smoke", name: "Doko Smoke Barbeque", cuisine: "Barbeque", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-tacos-ole", name: "Tacos Olé - SC", cuisine: "Tacos, Mexican", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-lunas-grill", name: "Luna's Grill", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-brown-shuga", name: "Brown Shuga Soul Food", cuisine: "Soul Food, Southern", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-haute-dog-lady", name: "The Haute Dog Lady", cuisine: "Hot Dogs", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-maineatz", name: "MainEatz", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-blue-collar-cafe", name: "Blue Collar Café Mobile Food", cuisine: "Southern", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-alsies-ice-cream", name: "Alsies Ice Cream Columbia, SC", cuisine: "Ice Cream", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-tru-italian-ice", name: "Tru Italian Ice", cuisine: "Italian Ice", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-browns-kabobbq", name: "Brown's KA-BOB-BQ", cuisine: "Kebabs, BBQ", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-cruisin-cuisine", name: "Cruisin Cuisine", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-la-dolce-vita", name: "La Dolce Vita Pizza", cuisine: "Pizza", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-brain-freeze", name: "Brain Freeze LLC", cuisine: "Frozen Treats", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-all-belgium-waffles", name: "All Belgium Waffles - Columbia", cuisine: "Waffles, Dessert", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-a-la-mode-cookie", name: "À la Mode Cookie Co.", cuisine: "Cookies, Dessert", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-size-matters-bbq", name: "Size Matters BBQ Bus", cuisine: "Barbeque", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-smoke-it-up", name: "Smoke It Up Food Truck", cuisine: "Barbeque", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-welcome2miami", name: "Welcome2Miami305", cuisine: "Cuban, Latin", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-ta-southern-eats", name: "T&A Southern Eats", cuisine: "Southern", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-bubblelicious", name: "Bubblelicious by Elevation Catering", cuisine: "Drinks, Dessert", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-break-nd-fast", name: "Break 'nd Fast", cuisine: "Breakfast", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-karens-kitchen", name: "Karen's Kitchen & Catering", cuisine: "Catering", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-celebrity-status", name: "Celebrity Status Catering", cuisine: "Catering", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-lick-ice-cream", name: "LICK Ice Cream Food Truck", cuisine: "Ice Cream", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-bone-in-bbq", name: "Bone-In Artisanal BBQ on Wheels", cuisine: "Barbeque", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  { id: "seed-2-fat-2-fly", name: "2 Fat 2 Fly", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC" },
  // Fixed-location Columbia businesses mapped from OpenStreetMap points; ownership remains unclaimed until verified.
  { id: "seed-fixed-drip-coffee", name: "Drip Coffee", cuisine: "Coffee shop", city: "Columbia", state: "SC", country: "US", area: "Five Points, Columbia, SC", address: "729 Saluda Ave, Columbia, SC 29205", lat: 33.9992267, lng: -81.0173688, isFixedLocation: true },
  { id: "seed-fixed-curiosity-coffee", name: "Curiosity Coffee Bar", cuisine: "Cafe, Bakery, Coffee shop", city: "Columbia", state: "SC", country: "US", area: "North Main, Columbia, SC", address: "2327 Main St, Columbia, SC 29201", lat: 34.0168063, lng: -81.0407018, isFixedLocation: true },
  { id: "seed-fixed-azalea-coffee", name: "Azalea Coffee Bar", cuisine: "Coffee shop", city: "Columbia", state: "SC", country: "US", area: "Devine Street, Columbia, SC", address: "2700 Devine St, Columbia, SC 29205", lat: 33.9979999, lng: -81.0053721, isFixedLocation: true },
  { id: "seed-fixed-farmers-market-xchange", name: "Farmers Market Xchange Bakehouse & Cafe", cuisine: "Market, Bakery, Cafe", city: "Columbia", state: "SC", country: "US", area: "Downtown Columbia, SC", address: "1237 Washington St, Columbia, SC 29201", lat: 34.0044915, lng: -81.0337115, isFixedLocation: true },

  // Overture Maps Places — sourced fixed-location candidates; not live until verified.
  { id: "seed-overture-d13d1174-8e2c-4937-8cba-c0d6994b7e84", name: "A.k. Locksmiths Ltd", cuisine: "key_and_locksmith", city: "LONDON", country: "GB", area: "LONDON, GB", address: "74 MILL LANE, LONDON, GB-WSM, NW6 1NL, GB", lat: 51.551329, lng: -0.199803, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-88f53093-9628-4d1c-9375-3601cf5e11c4", name: "ABF Freight", cuisine: "corporate_or_business_office", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "7424 Fairfield Rd, Columbia, SC, 29203, US", lat: 34.09628, lng: -81.026391, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-278c1a14-c476-4c11-8873-fb5dec27a6cc", name: "Alison Davidson Opticians", cuisine: "eyewear_store", city: "London", country: "GB", area: "London, GB", address: "76 Mill Ln, London, GB-ENG, NW6 1NL, GB", lat: 51.551426, lng: -0.199728, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-1a6e234c-989e-4105-b657-5d173556b5be", name: "Alpha Promotion", cuisine: "engineering_service", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "170 Sedore Ave, Fairview, NJ, 07022-1518, US", lat: 40.819911, lng: -74.007205, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-1a90d518-7391-4e32-9f13-609fc861b35a", name: "American Designers Agency", cuisine: "advertising_agency", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "1 Broad Ave #4, Fairview, NJ, 07022, US", lat: 40.814962, lng: -74.009528, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-c61433a7-5da7-4af3-b418-17064adc8573", name: "Auntie Anne's", cuisine: "bakery", city: "North Bergen", state: "NJ", country: "US", area: "North Bergen, NJ", address: "2100 88th St, North Bergen, NJ, 07047, US", lat: 40.813866, lng: -74.013809, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-f700f224-8d83-4d46-a2b1-a1a59ac1dcfd", name: "Bar One", cuisine: "sports_bar", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "560 Fairview Ave, Fairview, NJ, 07022, US", lat: 40.816375, lng: -74.004196, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-471fa202-b41a-4582-bdd1-7d4224cd2705", name: "BM Paradise Landscaping", cuisine: "landscaping", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "328 Lincolnshire Blvd, Columbia, SC, 29203, US", lat: 34.089714, lng: -81.033998, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-152f280d-53bf-42fb-83d2-5e88c544ac2d", name: "Bridal Reloved London West Hampstead - Sample Designer Wedding Dresses Boutique", cuisine: "bridal_shop", city: "London", country: "GB", area: "London, GB", address: "80 Mill Lane, London, NW6 1NL, GB", lat: 51.551482, lng: -0.199621, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-448bbb79-9350-45c8-91b4-e015ff5b3203", name: "Chefstravels", cuisine: "kitchen_supply_store", city: "London", country: "GB", area: "London, GB", address: "41 Ulysses Road West Hampstead, London, NW6 1ED, GB", lat: 51.553861, lng: -0.198258, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-162925c3-7cf4-4122-ab28-acabc2f1f3f9", name: "Coinstar Kiosk", cuisine: "money_transfer_service", city: "North Bergen", state: "NJ", country: "US", area: "North Bergen, NJ", address: "2100 88th Street, North Bergen, NJ, 07047, US", lat: 40.814077, lng: -74.013492, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-0e397b02-89c8-4903-8ff7-271e26b98447", name: "Conti Roofing Company", cuisine: "roofing", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "692 W Prospect Ave, Fairview, NJ, 07022-1523, US", lat: 40.819594, lng: -74.009013, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-950fdc59-61d6-49d2-ab5e-a409c4be01bc", name: "Creative Hair Studio", cuisine: "hair_salon", city: "LONDON", country: "GB", area: "LONDON, GB", address: "114 MILL LANE, LONDON, GB-WSM, NW6 1NF, GB", lat: 51.551632, lng: -0.197942, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-e290a741-a72e-4ff6-96dd-538930e2b9f4", name: "CubeSmart Self Storage", cuisine: "self_storage_facility", city: "North Bergen", state: "NJ", country: "US", area: "North Bergen, NJ", address: "2100 88th St Bldg 17, North Bergen, NJ, 07047, US", lat: 40.814946, lng: -74.015037, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-43a002e3-55ed-4326-82a4-10e2f0473ac0", name: "Curled Leaf", cuisine: "cafe", city: "London", country: "GB", area: "London, GB", address: "98 Mill Ln, London, GB-ENG, NW6 1NF, GB", lat: 51.551522, lng: -0.198795, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-eccdfc17-f6a9-44eb-b8c6-df752ca270f5", name: "Cutler Brothers Box and Lumber Company", cuisine: "manufacturer", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "711 W Prospect Ave, Fairview, NJ, 07022, US", lat: 40.819956, lng: -74.00926, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-e96c053d-33e4-42fa-9b0e-3542e474ca0c", name: "Derma Care London", cuisine: "spa", city: "LONDON", country: "GB", area: "LONDON, GB", address: "74 MILL LANE, LONDON, GB-ENG, NW6 1NL, GB", lat: 51.551329, lng: -0.199803, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-e3e1ba02-c372-4c42-a723-201f15c7a3ae", name: "ecoATM", cuisine: "vending_machine_supplier", city: "North Bergen", state: "NJ", country: "US", area: "North Bergen, NJ", address: "2100 88th St, North Bergen, NJ, 07047, US", lat: 40.81411, lng: -74.013541, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-70d265df-dc17-41cf-917d-e8a4e50fffb2", name: "Expo Sign", cuisine: "sign_making", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "691 W Prospect Ave, Fairview, NJ, 07022-1523, US", lat: 40.81983, lng: -74.008643, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-e22ed249-4b11-44f3-820f-63e5bb7556c2", name: "Flanagan's Community Care", cuisine: "assisted_living_facility", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "665 Sharpe Rd, Columbia, SC, 29203, US", lat: 34.090274, lng: -81.001033, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-6220b7db-540e-4c65-8500-5b8776c429f2", name: "Forklifts Inc", cuisine: "machine_and_tool_rental", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "7406 Fairfield Rd, Columbia, SC, 29203, US", lat: 34.093846, lng: -81.026487, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-ccc12d1c-49c3-4e3c-afd6-98d62c30ed09", name: "Gabrielli Volvo & Isuzu Truck Sales & Service, Fairview New Jersey", cuisine: "truck_dealer", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "109 Broad Ave, Fairview, NJ, 07022, US", lat: 40.818263, lng: -74.008284, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-4dd591d4-83aa-4589-a9c2-6b22217d765e", name: "Green Earth Services Inc", cuisine: "landscaping", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "7426 Fairfield Rd, Columbia, SC, 29203-9544, US", lat: 34.097391, lng: -81.025962, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-9615e479-bcab-45b8-93da-df5f1f62508b", name: "Green Leaf Restaurant", cuisine: "chinese_restaurant", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "175 Broad Ave #3, Fairview, NJ, 07022, US", lat: 40.819964, lng: -74.007967, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-65139044-9488-4ead-90b1-228f064924be", name: "Grow Your Garden with Sal", cuisine: "nursery_and_gardening_store", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "113 Hilltop Dr, Columbia, SC, 29203, US", lat: 34.091291, lng: -81.01195, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-14562de3-7195-4415-a552-c0ab3ac46d18", name: "Hill Haus Llc", cuisine: "restaurant", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "560 Fairview Ave, Fairview, NJ, 07022-1808, US", lat: 40.816351, lng: -74.004319, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-a557733c-c228-4ea6-beb3-c827c48247f3", name: "Hufnagel Landscape Design and Construction Group", cuisine: "contractor", city: "North Bergen", state: "NJ", country: "US", area: "North Bergen, NJ", address: "125 Broad Ave Ste 21, North Bergen, NJ, 07047, US", lat: 40.818677, lng: -74.012264, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-610f19f2-2319-4590-9f20-68112c3faf03", name: "Images Of London", cuisine: "arts_and_entertainment", city: "LONDON", country: "GB", area: "LONDON, GB", address: "18 ULYSSES ROAD, LONDON, GB-LND, NW6 1EE, GB", lat: 51.553997, lng: -0.19858, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-a1db9df9-7d32-4e94-b7fe-d89dd6112935", name: "Jackson Hewitt Tax Service", cuisine: "tax_service", city: "North Bergen", state: "NJ", country: "US", area: "North Bergen, NJ", address: "2100 88th St, North Bergen, NJ, 07047, US", lat: 40.814024, lng: -74.013401, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-e7e4a16a-69ea-4f5e-b6c3-99065396b96a", name: "Jinro Soju America", cuisine: "liquor_store", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "1 Broad Ave, Fairview, NJ, 07022, US", lat: 40.815177, lng: -74.009458, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-9a06645e-f232-45ff-af20-d5113dca7a88", name: "John Pryke And Partners", cuisine: "professional_service", city: "LONDON", country: "GB", area: "LONDON, GB", address: "108 MILL LANE, LONDON, GB-LND, NW6 1NF, GB", lat: 51.551556, lng: -0.19836, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-c8a5c5b4-2c04-43e3-99ed-bfd90ceff260", name: "JRD HOME LLC", cuisine: "roofing", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "614 Fairview Ave, Fairview, NJ, 07022, US", lat: 40.818161, lng: -74.005108, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-100f099c-ef1d-43cd-899a-03b4b689d614", name: "La Bella Luna", cuisine: "italian_restaurant", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "560 Fairview Ave, Fairview, NJ, 07022, US", lat: 40.816355, lng: -74.004255, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-cc2582b9-384a-46a7-a4a8-b57e695f1bc0", name: "LakeHouse Rental", cuisine: "arts_and_entertainment", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "8301 Wilson Blvd, Columbia, SC, 29203-9619, US", lat: 34.099465, lng: -80.992182, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-5fe05ab0-8ca5-41cb-915e-fda57ca489d8", name: "Marquis", cuisine: "clothing_company", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "13 Division St  Unit A, Fairview, NJ, 07022-1564, US", lat: 40.81577, lng: -74.010547, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-7db13432-e32a-4410-8b48-d00f7216b663", name: "Mc Kie's Heating & Air Conditioning", cuisine: "hvac_service", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "7412 Fairfield Rd, Columbia, SC, 29203-9544, US", lat: 34.094192, lng: -81.026037, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-4ca1be80-5410-4231-89cb-f74451e51f55", name: "Menendez Contracting LLC.", cuisine: "contractor", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "623 Prospect Ave, Fairview, NJ, 07022-1829, US", lat: 40.81806, lng: -74.004979, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-cce99a50-5f9f-4292-8068-22e7dc0a798a", name: "Mid-Carolina Steel & Recycling", cuisine: "recycling_center", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "7425 Fairfield Rd, Columbia, SC, 29203-9543, US", lat: 34.096858, lng: -81.027367, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-188e063b-b679-487f-8fc9-928409583d31", name: "Mike Santos Iron Works", cuisine: "contractor", city: "Fairview", state: "NJ", country: "US", area: "Fairview, NJ", address: "579 Fairview Ave, Fairview, NJ, 07022, US", lat: 40.816874, lng: -74.004126, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-6ad77478-d463-437f-b83d-4c9f64c5fcb8", name: "Mill Lane Veterinary Surgery", cuisine: "veterinarian", city: "London", country: "GB", area: "London, GB", address: "Mill Lane Vets, 68-70 Mill Ln, London, GB-ENG, NW6 1NJ, GB", lat: 51.551362, lng: -0.19998, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-c1987102-51b8-4f78-be52-24723844bd7d", name: "Modern Day Homes", cuisine: "real_estate_service", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "8001 Wilson Blvd, Columbia, SC, 29203-9615, US", lat: 34.090834, lng: -80.995218, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-69be2a8d-4a73-4cac-9f22-062b06182d3b", name: "MoneyGram", cuisine: "money_transfer_service", city: "North Bergen", state: "NJ", country: "US", area: "North Bergen, NJ", address: "2100 88th Street, North Bergen, NJ, 07047, US", lat: 40.814106, lng: -74.013503, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-29211d40-c21e-4624-9e82-1933c323c255", name: "Monsters of Art Studio & Gallery", cuisine: "tattoo_and_piercing", city: "London", country: "GB", area: "London, GB", address: "112 Mill Lane, London, GB-ENG, NW6 1NF, GB", lat: 51.551756, lng: -0.198081, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-7cb8a722-3254-47ab-90e0-c5d981c7289b", name: "Mumbai Restaurant and Lounge", cuisine: "bar_and_grill_restaurant", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "7430 Fairfield Rd, Columbia, SC, 29203, US", lat: 34.098013, lng: -81.025978, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-f0f98014-8093-4a95-8ea0-61f390d29026", name: "Norman Motors Ltd", cuisine: "auto_parts_store", city: "London", country: "GB", area: "London, GB", address: "100 Mill Ln, London, GB-ENG, NW6 1NF, GB", lat: 51.551569, lng: -0.198703, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-a4895fa1-b92d-4a65-b93c-4f90b660961e", name: "North Bergen Pool", cuisine: "swimming_pool", city: "North Bergen", state: "NJ", country: "US", area: "North Bergen, NJ", address: "2111 91st St, North Bergen, NJ, 07047, US", lat: 40.814771, lng: -74.017366, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-e88c6390-0bbe-461a-838f-04366d0e152a", name: "Pnd Motel Corp", cuisine: "lodging", city: "North Bergen", state: "NJ", country: "US", area: "North Bergen, NJ", address: "9140 Tonnelle Ave, North Bergen, NJ, 07047-4707, US", lat: 40.814199, lng: -74.009464, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-f37eda1b-8114-4260-98de-bd14b34ae24e", name: "SC Department of Education Richland Bus Shop", cuisine: "rental_service", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "8016 Wilson Blvd, Columbia, SC, 29203, US", lat: 34.094224, lng: -80.993137, isFixedLocation: true, source: "Overture Maps Places" },
  { id: "seed-overture-87e7a1e0-d617-4b83-9b8a-368a9ec55e73", name: "So Fresh So Clean Janitorial Service", cuisine: "office_cleaning", city: "Columbia", state: "SC", country: "US", area: "Columbia, SC", address: "600 Crane Church Rd, Columbia, SC, 29203, US", lat: 34.092491, lng: -81.030639, isFixedLocation: true, source: "Overture Maps Places" },
]
