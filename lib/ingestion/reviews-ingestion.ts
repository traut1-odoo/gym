import prisma from "@/lib/prisma";
import { subDays, subHours } from "date-fns";
import { ReviewSource, SentimentLabel } from "@prisma/client";

const POSITIVE_REVIEWS = [
  "Absolutely love this gym! The instructors are world-class and the community is so welcoming.",
  "Best gym I've ever joined. Clean facilities, great equipment, and the classes are challenging but fun.",
  "The HIIT classes have transformed my fitness. I've lost 15 lbs in 3 months!",
  "Amazing atmosphere. The coaches really push you to your limits in the best way possible.",
  "Staff is super friendly and knowledgeable. Highly recommend to anyone looking to get fit.",
  "The yoga classes are phenomenal. I've been going for 6 months and feel better than ever.",
  "Great value for the price. Tons of equipment and never too crowded.",
  "Love the new app for booking classes! So easy to use.",
];

const NEUTRAL_REVIEWS = [
  "Decent gym overall. Nothing spectacular but gets the job done. Parking can be tricky.",
  "Good facilities but the changing rooms need some updates. Classes are solid though.",
  "It's okay. Some equipment is dated but the staff is friendly. Considering upgrading my membership.",
  "Average gym. Price point is fair. Could use more class variety on weekends.",
  "Fine for what it is. Wish there were more peak-time slots available.",
];

const NEGATIVE_REVIEWS = [
  "The gym is always overcrowded during peak hours. Hard to get a machine.",
  "Had to cancel my membership due to billing issues. Customer service was slow to respond.",
  "Some equipment has been broken for weeks with no signs of repair.",
  "Classes fill up too quickly and the waitlist system is frustrating.",
];

function computeSentiment(text: string): { score: number; label: SentimentLabel } {
  const positiveWords = ["love", "great", "amazing", "best", "excellent", "fantastic", "wonderful", "highly recommend", "phenomenal", "transforme"];
  const negativeWords = ["bad", "terrible", "awful", "broken", "slow", "frustrated", "cancel", "overcrowded", "issues"];

  const lower = text.toLowerCase();
  let score = 0;

  for (const word of positiveWords) {
    if (lower.includes(word)) score += 0.15;
  }
  for (const word of negativeWords) {
    if (lower.includes(word)) score -= 0.2;
  }

  score = Math.max(-1, Math.min(1, score));

  const label: SentimentLabel =
    score > 0.1 ? "POSITIVE" : score < -0.1 ? "NEGATIVE" : "NEUTRAL";

  return { score, label };
}

const REVIEWER_NAMES = [
  "Alexandra M.", "James T.", "Priya K.", "Marcus L.", "Sophie B.",
  "Ryan C.", "Isabella W.", "Tyler H.", "Natasha R.", "Kevin O.",
  "Megan S.", "David P.", "Claire N.", "Jonathan F.", "Amber D.",
  "Brandon E.", "Lily X.", "Connor M.", "Hannah J.", "Ethan V.",
];

export async function syncReviewsData(workspaceId: string): Promise<{
  reviews: number;
  errors: string[];
}> {
  const errors: string[] = [];

  // Clear existing mock reviews
  await prisma.review.deleteMany({
    where: { workspaceId, source: "GOOGLE" },
  });

  const now = new Date();
  const reviews: Array<{
    workspaceId: string;
    source: ReviewSource;
    rating: number;
    text: string;
    sentimentScore: number;
    sentimentLabel: SentimentLabel;
    authorName: string;
    reviewedAt: Date;
    responseText?: string;
    respondedAt?: Date;
  }> = [];

  // Generate 60 reviews over the last 6 months
  for (let i = 0; i < 60; i++) {
    const daysAgo = Math.floor(Math.random() * 180);
    const reviewedAt = subDays(now, daysAgo);

    // Weighted distribution: 70% positive, 20% neutral, 10% negative
    const rand = Math.random();
    let text: string;
    let rating: number;

    if (rand < 0.70) {
      text = POSITIVE_REVIEWS[Math.floor(Math.random() * POSITIVE_REVIEWS.length)];
      rating = 4 + Math.random(); // 4.0 - 5.0
    } else if (rand < 0.90) {
      text = NEUTRAL_REVIEWS[Math.floor(Math.random() * NEUTRAL_REVIEWS.length)];
      rating = 3 + Math.random(); // 3.0 - 4.0
    } else {
      text = NEGATIVE_REVIEWS[Math.floor(Math.random() * NEGATIVE_REVIEWS.length)];
      rating = 1 + Math.random() * 2; // 1.0 - 3.0
    }

    const { score, label } = computeSentiment(text);
    const authorName = REVIEWER_NAMES[Math.floor(Math.random() * REVIEWER_NAMES.length)];

    // Some reviews have responses
    const hasResponse = Math.random() > 0.4;

    reviews.push({
      workspaceId,
      source: "GOOGLE",
      rating: Math.round(rating * 10) / 10,
      text,
      sentimentScore: score,
      sentimentLabel: label,
      authorName,
      reviewedAt,
      responseText: hasResponse
        ? "Thank you for your feedback! We truly appreciate your support and look forward to seeing you at the gym soon."
        : undefined,
      respondedAt: hasResponse ? subHours(reviewedAt, -Math.floor(Math.random() * 48)) : undefined,
    });
  }

  await prisma.review.createMany({ data: reviews });

  return { reviews: reviews.length, errors };
}
