// The six cities in the dataset, with some well-known areas in each.
// We use an area's position to work out how far a restaurant is. Positions are
// approximate, which is close enough for a delivery estimate.

type Position = { lat: number; lng: number };

// Used when we know the city but not the area, as in the judges' test users.
export const CITY_CENTRE = "City centre";

export const PLACES: Record<string, Record<string, Position>> = {
  Bengaluru: {
    [CITY_CENTRE]: { lat: 12.9716, lng: 77.5946 },
    Indiranagar: { lat: 12.9784, lng: 77.6408 },
    Jayanagar: { lat: 12.9308, lng: 77.5838 },
    Koramangala: { lat: 12.9352, lng: 77.6245 },
    Malleshwaram: { lat: 13.0031, lng: 77.5643 },
  },
  Chennai: {
    [CITY_CENTRE]: { lat: 13.0827, lng: 80.2707 },
    Adyar: { lat: 13.0012, lng: 80.2565 },
    "Anna Nagar": { lat: 13.085, lng: 80.2101 },
    Mylapore: { lat: 13.0368, lng: 80.2676 },
    "T. Nagar": { lat: 13.0418, lng: 80.2341 },
  },
  Delhi: {
    [CITY_CENTRE]: { lat: 28.6315, lng: 77.2167 },
    "Hauz Khas": { lat: 28.5494, lng: 77.2001 },
    "Karol Bagh": { lat: 28.6514, lng: 77.1907 },
    "Lajpat Nagar": { lat: 28.5677, lng: 77.2433 },
    "Civil Lines": { lat: 28.6814, lng: 77.2226 },
  },
  Hyderabad: {
    [CITY_CENTRE]: { lat: 17.385, lng: 78.4867 },
    "Banjara Hills": { lat: 17.4156, lng: 78.4347 },
    Begumpet: { lat: 17.4447, lng: 78.4664 },
    Charminar: { lat: 17.3616, lng: 78.4747 },
    Secunderabad: { lat: 17.4399, lng: 78.4983 },
  },
  Mumbai: {
    [CITY_CENTRE]: { lat: 19.076, lng: 72.8777 },
    Andheri: { lat: 19.1136, lng: 72.8697 },
    Bandra: { lat: 19.0596, lng: 72.8295 },
    Dadar: { lat: 19.0178, lng: 72.8478 },
    Powai: { lat: 19.1176, lng: 72.906 },
  },
  Pune: {
    [CITY_CENTRE]: { lat: 18.5204, lng: 73.8567 },
    Aundh: { lat: 18.558, lng: 73.8075 },
    Hadapsar: { lat: 18.5089, lng: 73.926 },
    Kothrud: { lat: 18.5074, lng: 73.8077 },
    "Viman Nagar": { lat: 18.5679, lng: 73.9143 },
  },
};

export const CITIES = Object.keys(PLACES);
