import { initBotId } from "botid/client/core"

initBotId({
  protect: [
    { path: "/api/auth/sign-up", method: "POST" },
    { path: "/api/vendor/claim", method: "POST" },
    { path: "/api/private-events", method: "POST" },
  ],
})
