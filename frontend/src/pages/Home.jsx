import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/api";
import Navbar from "../components/Navbar";
import FoodCard from "../components/FoodCard";
import useCatalogCart from "../hooks/useCatalogCart";
import Icon from "../components/Icon";
import { useAuth } from "../context/AuthContext";
import FoodGridSkeleton from "../components/FoodGridSkeleton";
import EmptyState from "../components/EmptyState";
import { foodImageSource, handleFoodImageError } from "../utils/foodImage";
import "./beyond-promo.css";
import "./home.css";

function Home() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const cartItems = useCatalogCart();
  const [searchQuery, setSearchQuery] = useState("");
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState("");
  const [loadingCollections, setLoadingCollections] = useState(true);
  const [collectionsError, setCollectionsError] = useState("");
  const [featuredFoods, setFeaturedFoods] = useState([]);
  const [collections, setCollections] = useState([]);
  const [footerSettings, setFooterSettings] = useState(null);
  const [loadingFoods, setLoadingFoods] = useState(true);
  const [featuredError, setFeaturedError] = useState("");

  const defaultFooterSettings = {
    brandIcon: "🍽",
    brandName: "QuickBite.",
    description: "Browse meals, place orders, and follow delivery updates with QuickBite.",

    quickLinksTitle: "Quick Links",
    quickLink1Label: "Home",
    quickLink1Url: "/",
    quickLink2Label: "Menu",
    quickLink2Url: "/menu",
    quickLink3Label: "Orders",
    quickLink3Url: "/customer/orders",

    resourceTitle: "Resource",
    resourceLink1Label: "Careers",
    resourceLink1Url: "/careers",
    resourceLink2Label: "Contact",
    resourceLink2Url: "/contact",
    resourceLink3Label: "Support",
    resourceLink3Url: "/support",

    copyrightText: "© 2026 QuickBite. All rights reserved.",
  };

  const loadFeaturedFoods = useCallback(() => {
    api.get("/foods/available", { timeout: 20000 })
      .then((response) => {
        if (!Array.isArray(response.data)) throw new Error("Invalid food response");
        setFeaturedFoods(response.data.slice(0, 6));
      })
      .catch((error) => {
        console.error("Failed to load featured foods", error);
        setFeaturedFoods([]);
        setFeaturedError("We couldn't load featured meals. Please try again.");
      })
      .finally(() => setLoadingFoods(false));
  }, []);

  const retryFeaturedFoods = () => {
    setLoadingFoods(true);
    setFeaturedError("");
    loadFeaturedFoods();
  };

  const loadCategories = useCallback(() => {
    api.get("/categories", { timeout: 20000 })
      .then((response) => {
        if (!Array.isArray(response.data)) throw new Error("Invalid category response");
        setCategories(response.data);
      })
      .catch((error) => {
        console.error("Failed to load categories", error);
        setCategories([]);
        setCategoryError("Categories are unavailable right now.");
      })
      .finally(() => setLoadingCategories(false));
  }, []);

  const loadCollections = useCallback(() => {
    api.get("/collections", { timeout: 20000 })
      .then((response) => {
        if (!Array.isArray(response.data)) throw new Error("Invalid collection response");
        setCollections(response.data);
      })
      .catch((error) => {
        console.error("Failed to load collections", error);
        setCollections([]);
        setCollectionsError("Collections are unavailable right now.");
      })
      .finally(() => setLoadingCollections(false));
  }, []);

  const retryCategories = () => {
    setLoadingCategories(true);
    setCategoryError("");
    loadCategories();
  };
  const retryCollections = () => {
    setLoadingCollections(true);
    setCollectionsError("");
    loadCollections();
  };

  useEffect(() => {
    loadFeaturedFoods();
    loadCategories();
    loadCollections();

    const loadFooterSettings = async () => {
      try {
        const response = await api.get("/footer-settings", { timeout: 20000 });
        setFooterSettings(response.data);
      } catch (error) {
        console.error("Failed to load footer settings", error);
      }
    };
    loadFooterSettings();
  }, [loadFeaturedFoods, loadCategories, loadCollections]);

  const firstName = currentUser?.role === "CUSTOMER" ? currentUser.fullName?.trim().split(/\s+/)[0] : null;
  const submitSearch = (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    navigate(query ? `/menu?q=${encodeURIComponent(query)}` : "/menu");
  };

  const footer = footerSettings || defaultFooterSettings;

  const renderFooterLink = (label, url) => {
    if (!label || !url) return null;

    if (url.startsWith("/")) {
      return (
        <Link to={url} key={label}>
          {label}
        </Link>
      );
    }

    return (
      <a href={url} key={label} target="_blank" rel="noreferrer">
        {label}
      </a>
    );
  };

  return (
    <div className="app-page homepage">
      <Navbar />

      <section className="home-hero" aria-labelledby="home-hero-title">
        <picture className="home-hero-media">
          <source media="(max-width: 700px)" srcSet="/media/quickbite-hero-mobile.webp" />
          <img
            src="/media/quickbite-hero-desktop.webp"
            alt="Burger with fries and an iced drink"
            width="1600"
            height="900"
            loading="eager"
            decoding="async"
            fetchPriority="high"
          />
        </picture>
        <div className="home-hero-content">
          <p className="home-hero-eyebrow">FRESHLY MADE. FULL OF FLAVOUR.</p>
          <h1 id="home-hero-title">Good food.<br /><span>Great moments.</span></h1>
          <p className="home-hero-description">Your favourites, delivered to your doorstep.</p>
          <Link to="/menu" className="home-hero-cta">Explore Menu <span aria-hidden="true">↗</span></Link>
        </div>
      </section>

      <section className="home-discovery" aria-labelledby="home-discovery-title">
        <div className="home-discovery-heading">
          <div>
            <p className="home-section-kicker">FIND YOUR NEXT FAVOURITE</p>
            <h2 id="home-discovery-title">{firstName ? `Welcome back, ${firstName}.` : "What are you craving today?"}</h2>
          </div>
          <form className="home-search" role="search" onSubmit={submitSearch}>
            <label className="home-search-label" htmlFor="home-food-search">Search the menu</label>
            <div className="home-search-controls">
              <input id="home-food-search" type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search meals or categories" maxLength={80} />
              <button type="submit">Search <span aria-hidden="true">↗</span></button>
            </div>
          </form>
        </div>
        <div className="home-category-header">
          <h3>Browse categories</h3>
          <Link to="/menu">View all meals <span aria-hidden="true">↗</span></Link>
        </div>
        {loadingCategories ? (
          <p className="home-inline-state" role="status">Loading categories…</p>
        ) : categoryError ? (
          <p className="home-inline-state" role="alert">{categoryError} <button type="button" onClick={retryCategories}>Try again</button></p>
        ) : categories.length === 0 ? (
          <p className="home-inline-state">No categories yet. <Link to="/menu">Browse all meals</Link></p>
        ) : (
          <div className="home-category-list" aria-label="Food categories">
            {categories.map((category) => (
              <Link className="home-category-card" key={category.id} to={`/menu?category=${encodeURIComponent(category.id)}`}>
                <span className="home-category-icon"><Icon name="category" size={22} /></span>
                <span className="home-category-name">{category.name}</span>
                <span className="home-category-arrow" aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="featured-section">
        <div className="section-title">
          <h2>Featured Meals</h2>
          <p>Explore the meals available on our menu</p>
        </div>

        {loadingFoods ? (
          <FoodGridSkeleton count={6} />
        ) : featuredError ? (
          <EmptyState
            icon="⚠️"
            title="Featured meals are unavailable"
            text={featuredError}
            actionText="Try again"
            onAction={retryFeaturedFoods}
          />
        ) : featuredFoods.length === 0 ? (
          <EmptyState
            icon="🍽️"
            title="No food items available"
            text="Food items added by admin will appear here."
            actionText="Check again"
            onAction={retryFeaturedFoods}
          />
        ) : (
          <div className="food-grid">
            {featuredFoods.map((food) => (
              <FoodCard food={food} cartItem={cartItems.find((item) => String(item.foodItem?.id) === String(food.id))} key={food.id} />
            ))}
          </div>
        )}

        <div className="center-action">
          <Link to="/menu" className="hero-btn">
            View Full Menu
          </Link>
        </div>
      </section>

      <section className="collections-section" aria-labelledby="home-collections-title">
        <div className="section-title">
          <h2 id="home-collections-title">Top Collections</h2>
          <p>Explore collections from the QuickBite menu</p>
        </div>
        {loadingCollections ? (
          <p className="home-inline-state" role="status">Loading collections…</p>
        ) : collectionsError ? (
          <p className="home-inline-state" role="alert">{collectionsError} <button type="button" onClick={retryCollections}>Try again</button></p>
        ) : collections.length === 0 ? (
          <p className="home-inline-state">Collections will appear here when available.</p>
        ) : (
          <div className="home-collections-grid">
            {collections.map((collection) => (
              <article className="collection-card home-collection-card" key={collection.id}>
                <img src={foodImageSource(collection.imageUrl)} alt="" onError={handleFoodImageError} loading="lazy" decoding="async" width="400" height="300" />
                <h3>{collection.title}</h3>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="home-service-highlights" aria-label="How QuickBite works">
        <div className="home-service-item">
          <span className="home-service-icon"><Icon name="menu" size={22} /></span>
          <div><h3>Find a favourite</h3><p>Browse available meals and categories.</p></div>
        </div>
        <div className="home-service-item">
          <span className="home-service-icon"><Icon name="cart" size={22} /></span>
          <div><h3>Build your order</h3><p>Add dishes to your cart and review checkout.</p></div>
        </div>
        <div className="home-service-item">
          <span className="home-service-icon"><Icon name="orders" size={22} /></span>
          <div><h3>Follow the journey</h3><p>See your orders and available tracking updates.</p></div>
        </div>
      </section>

      <section className="beyond-promo-section" aria-labelledby="beyond-promo-title">
        <div className="beyond-promo">
          <div className="beyond-promo-copy">
            <span className="beyond-promo-eyebrow">BEYOND THE BITE <i aria-hidden="true" /></span>
            <h2 id="beyond-promo-title">Every layer. Every flavour. Every moment.</h2>
            <p>Discover food from a different perspective.</p>
            <Link to="/beyond-the-bite" className="beyond-promo-link">Explore the Experience <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="beyond-promo-visual" aria-hidden="true">
            <img src="/beyond-the-bite/frames/frame-000.webp" alt="" loading="lazy" decoding="async" fetchPriority="low" width="1280" height="720" />
          </div>
        </div>
      </section>

      <footer className="footer">
        <div>
          <h3>
            {footer.brandIcon} {footer.brandName}
          </h3>

          <p>{footer.description}</p>

          {footer.copyrightText && (
            <p className="footer-copyright">{footer.copyrightText}</p>
          )}
        </div>

        <nav aria-label={footer.quickLinksTitle || "Quick links"}>
          <h4>{footer.quickLinksTitle}</h4>

          {renderFooterLink(footer.quickLink1Label, footer.quickLink1Url)}
          {renderFooterLink(footer.quickLink2Label, footer.quickLink2Url)}
          {renderFooterLink(footer.quickLink3Label, footer.quickLink3Url)}
        </nav>

        <nav aria-label={footer.resourceTitle || "Resources"}>
          <h4>{footer.resourceTitle}</h4>

          {renderFooterLink(footer.resourceLink1Label, footer.resourceLink1Url)}
          {renderFooterLink(footer.resourceLink2Label, footer.resourceLink2Url)}
          {renderFooterLink(footer.resourceLink3Label, footer.resourceLink3Url)}
        </nav>
      </footer>
    </div>
  );
}

export default Home;
