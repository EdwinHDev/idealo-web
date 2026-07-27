import { create } from "zustand";
import { persist } from "zustand/middleware";
import axios from "axios";

interface ExchangeRateState {
  rate: number;
  lastFetched: number | null;
  isLoading: boolean;
  error: string | null;
  setRate: (rate: number) => void;
  fetchRate: (force?: boolean) => Promise<number>;
}

const DEFAULT_RATE = 40.0;
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour in ms

export const useExchangeRateStore = create<ExchangeRateState>()(
  persist(
    (set, get) => ({
      rate: DEFAULT_RATE,
      lastFetched: null,
      isLoading: false,
      error: null,
      setRate: (newRate: number) => set({ rate: Number(Number(newRate).toFixed(2)) }),
      fetchRate: async (force = false) => {
        const { lastFetched, rate, isLoading } = get();
        const now = Date.now();

        // Use cached value if not expired and not forced
        if (!force && lastFetched && now - lastFetched < CACHE_DURATION) {
          return rate;
        }

        if (isLoading) return rate;

        set({ isLoading: true, error: null });

        try {
          // Direct fetch from DolarApi (using the oficial Euro rate as requested)
          const response = await axios.get("https://ve.dolarapi.com/v1/euros/oficial");

          // Use 'promedio', fallback to 'venta', fallback to DEFAULT_RATE
          const fetchedRate = Number(response.data.promedio || response.data.venta || DEFAULT_RATE);
          const roundedRate = Number(fetchedRate.toFixed(2));

          if (!isNaN(roundedRate) && roundedRate > 0) {
            set({ rate: roundedRate, lastFetched: now, isLoading: false, error: null });
            return roundedRate;
          } else {
            throw new Error("Invalid rate format received from DolarApi");
          }
        } catch (err: any) {
          console.log("Error fetching exchange rate from DolarApi:", err);
          set({
            error: err.message || "Failed to fetch rate",
            isLoading: false,
            // Keep using the existing rate as fallback, but set lastFetched to prevent spamming
            lastFetched: now,
          });
          return get().rate;
        }
      },
    }),
    {
      name: "idealo-exchange-rate-storage",
      partialize: (state) => ({
        rate: state.rate,
        lastFetched: state.lastFetched,
      }),
    }
  )
);

export function useExchangeRate() {
  const store = useExchangeRateStore();

  const convertToVES = (usdAmount: number | null | undefined): number => {
    if (usdAmount === null || usdAmount === undefined || isNaN(usdAmount)) return 0;
    return Number((usdAmount * store.rate).toFixed(2));
  };

  return {
    rate: store.rate,
    isLoading: store.isLoading,
    error: store.error,
    setRate: store.setRate,
    fetchRate: store.fetchRate,
    convertToVES,
  };
}
