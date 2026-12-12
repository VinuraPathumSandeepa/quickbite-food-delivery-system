function FoodGridSkeleton({ count = 6 }) {
  return (
    <div className="food-grid food-grid-skeleton" role="status" aria-label="Loading meals">
      {Array.from({ length: count }, (_, index) => (
        <div className="food-skeleton-card" aria-hidden="true" key={index}>
          <div className="food-skeleton-image" />
          <div className="food-skeleton-copy">
            <span className="food-skeleton-line food-skeleton-line-short" />
            <span className="food-skeleton-line" />
            <span className="food-skeleton-line" />
            <span className="food-skeleton-action" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default FoodGridSkeleton;
