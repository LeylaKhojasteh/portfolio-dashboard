export interface MarketIndicatorDto {
  id: number;
  indicatorDate: Date;
  usdToToman: number;
  btcToUsd: number;
  gold18ToToman: number;
  notes: string | null;
}
