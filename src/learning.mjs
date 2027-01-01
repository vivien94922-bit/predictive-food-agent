
export function recordFeedback(profile, item, feedback) {
    // Validate food name and rating
    if (
      !item ||
      !Number.isInteger(feedback.rating) ||
      feedback.rating < 1 ||
      feedback.rating > 5
    ) {
      throw new Error("請提供有效評分");
    }

    // Keep existing preference weights
    const weights = { ...(profile.weights || {}) };

    // Adjust preference according to rating
    let adjustment = 0;

    if (feedback.rating >= 4) {
      adjustment = 1;
    } else if (feedback.rating <= 2) {
      adjustment = -2;
    }

    // Keep weights between -5 and +5
    weights[item] = Math.max(
      -5,
      Math.min(5, (weights[item] || 0) + adjustment)
    );

    // Save feedback history
    const feedbackHistory = [
      ...(profile.feedback || []),
      {
        item,
        ...feedback,
        date: new Date().toISOString()
      }
    ];

    return {
      ...profile,
      weights,
      feedback: feedbackHistory
    };
  }
