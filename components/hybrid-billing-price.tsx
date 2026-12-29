"use client"

import { useEffect, useState } from "react"
import { getGooglePlayProduct, type GooglePlayPlan } from "@/lib/google-play-products"
import { getGooglePlayProductDetails, isGooglePlayAppShell } from "@/lib/google-play-billing-client"

export function HybridBillingPrice({ plan, fallbackPrice }: { plan: GooglePlayPlan; fallbackPrice: string }) {
  const [display, setDisplay] = useState(fallbackPrice)
  useEffect(() => {
    let mounted = true
    if (!isGooglePlayAppShell()) return
    void (async () => {
      try {
        const product = getGooglePlayProduct(plan)
        const details = product ? await getGooglePlayProductDetails(product.sku) : null
        if (details?.price && mounted) {
          setDisplay(new Intl.NumberFormat(navigator.language, {
            style: "currency",
            currency: details.price.currency,
          }).format(Number(details.price.value)))
        } else if (mounted) {
          setDisplay("Price shown by Google Play")
        }
      } catch {
        if (mounted) setDisplay("Price shown by Google Play")
      }
    })()
    return () => { mounted = false }
  }, [plan, fallbackPrice])
  return <>{display}</>
}
