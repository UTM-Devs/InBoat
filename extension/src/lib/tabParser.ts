export interface ParsedTabJob {
  url: string;
  roleTitle: string;
  companyName: string;
}

export function parseJobFromTab(rawUrl: string, rawTitle: string): ParsedTabJob {
  let cleanUrl = rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.includes('linkedin.com')) {
      cleanUrl = `${parsed.origin}${parsed.pathname}`;
    }
  } catch {
    // Keep original if URL parsing fails
  }

  let roleTitle: string;
  let companyName = '';

  const withoutSite = rawTitle
    .replace(/\s*\|\s*(LinkedIn|Glassdoor|Indeed|TopJobs).*$/i, '')
    .trim();

  if (withoutSite.includes(' - ')) {
    const parts = withoutSite.split(' - ');
    roleTitle = parts[0].trim();
    companyName = parts[1].trim();
  } else if (withoutSite.includes(' at ')) {
    const parts = withoutSite.split(' at ');
    roleTitle = parts[0].trim();
    companyName = parts[1].trim();
  } else if (withoutSite.includes(' @ ')) {
    const parts = withoutSite.split(' @ ');
    roleTitle = parts[0].trim();
    companyName = parts[1].trim();
  } else {
    roleTitle = withoutSite;
  }

  return {
    url: cleanUrl,
    roleTitle,
    companyName,
  };
}