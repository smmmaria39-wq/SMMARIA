// SMMARIA Social Tools — application entry point
import "./social-api.js";
import { initializeSocialNavigation } from "./social-navigation.js";
import { initializeSocialFavorites } from "./social-favorites.js";
import { initializeSocialBilling } from "./social-billing.js";
import { getAllSocialTools } from "./social-registry.js";

document.addEventListener("DOMContentLoaded", () => {
    console.log("SMMARIA Social Tools Started");
    initializeSocialNavigation();
    initializeSocialFavorites();
    initializeSocialBilling();
    console.log("Registered tools:", getAllSocialTools().length);
    document.dispatchEvent(new CustomEvent("socialtools:ready"));
});
