export interface Coordinates {
  readonly lat: number;
  readonly lon: number;
}

export interface SuggestionItem extends Coordinates {
  readonly name: string;
  readonly state?: string;
  readonly country: string;
  readonly label: string;
}
