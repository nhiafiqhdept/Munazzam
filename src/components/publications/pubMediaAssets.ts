import pubCoverLead from '../../assets/images/pub_cover_lead_1798036270180.jpg';
import pubCoverEssay from '../../assets/images/pub_cover_essay_1798036271530.jpg';
import pubCoverOutreach from '../../assets/images/pub_cover_outreach_1798036273833.jpg';
import pubCoverResearch from '../../assets/images/pub_cover_research_1798036273556.jpg';
import { PublicationFormat } from '../../types';

export const PUB_EDITORIAL_COVERS = {
  lead: pubCoverLead,
  essay: pubCoverEssay,
  outreach: pubCoverOutreach,
  research: pubCoverResearch,
} as const;

export function getFallbackCoverForFormat(format?: PublicationFormat): string {
  switch (format) {
    case 'outreach':
    case 'press_clipping':
      return pubCoverOutreach;
    case 'research':
    case 'newsletter':
      return pubCoverResearch;
    case 'story':
    case 'writing':
    case 'diary':
    case 'poetry':
    case 'essay':
    case 'article':
      return pubCoverEssay;
    default:
      return pubCoverLead;
  }
}
