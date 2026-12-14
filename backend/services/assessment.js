export function normalizeQuestionText(text, repoData, repoUrls) {
  const question = String(text || 'Explain a technical decision you made in a recent project.');
  const unsupportedGitPremise =
    /(?:lack|absence|no|not enough|insufficient)\s+(?:of\s+)?(?:evidence|proof).*\b(?:git|github|repository)\b|\b(?:git|github|repository)\b.*(?:lack|absence|no|not enough|insufficient)\s+(?:of\s+)?(?:evidence|proof)/i.test(
      question
    );
  if (!unsupportedGitPremise) return question;

  const firstRepoData = Array.isArray(repoData) ? repoData[0] : repoData;
  const repositoryName = firstRepoData?.repository?.name || 'this project';
  const hasRepoUrl = Array.isArray(repoUrls) ? repoUrls.length > 0 : !!repoUrls;
  const hasGithub = firstRepoData?.repository || firstRepoData?.evidence?.hosted_on_github;

  if (hasRepoUrl || hasGithub) {
    return `How did you use Git and GitHub while developing ${repositoryName}? Describe your version-control workflow, collaboration or review practices, and what you learned.`;
  }

  return 'If you have used Git or GitHub in your projects, describe your version-control workflow and how it supported your development process.';
}

export function guardReportAgainstWeakAnswers(report, answerQuality) {
  // The local check measures answer detail. A low model score or a missing
  // review is not evidence that the candidate submitted an empty answer.
  const weak = new Set((answerQuality.weak_questions || []).map((item) => String(item.questionId)));
  const reviews = Array.isArray(report.answer_reviews) ? report.answer_reviews : [];
  const count = answerQuality.weak_count ?? weak.size;
  if (!count) return { ...report, answer_reviews: reviews };

  const allWeak = answerQuality.substantive_count === 0;
  const answerReviews = reviews.map((review) => {
    const id = String(review.question_id ?? review.questionId);
    if (!weak.has(id)) return review;
    const { breakdown, ...original } = review;
    const score = allWeak ? 0 : Math.min(review.score, 40);
    // A local cap cannot be attributed to any one rubric criterion.
    return {
      ...original,
      question_id: id,
      score,
      ...(breakdown && score === review.score ? { breakdown } : {}),
      strengths: [],
      gaps: [
        'Explain a specific decision and how you checked the result.',
        ...(review.gaps || []).slice(0, 11),
      ],
      feedback:
        'Give a concrete example. Explain what you did, why you chose it and what happened.',
      evidence_quote: '',
    };
  });
  const warning =
    count === 1
      ? 'One answer needs more detail to assess your reasoning.'
      : count + ' answers need more detail to assess your reasoning.';
  return {
    ...report,
    ...(allWeak ? { recommended_level: 'Insufficient evidence', strengths: [] } : {}),
    gaps: [warning, ...(report.gaps || []).filter((gap) => gap !== warning).slice(0, 11)],
    answer_reviews: answerReviews,
  };
}
