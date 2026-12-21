// Paseo injects this API on both sides. Keep its development-only declarations
// here so the standalone plugin can compile without installing @getpaseo/client.
type TabNamerHostApi = import("@getpaseo/client").PaseoApi;
