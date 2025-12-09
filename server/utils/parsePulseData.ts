import type { PulseData } from '../../types/pulseData'

export function parsePulseData(data: PulseData) {
  // --- JIRA Section ---
  const jira = data.jira;

  // Totals and Lists
  const totalActiveTickets = jira.totalActiveTickets;
  const ticketCounts = jira.ticketCounts;
  const projectList = Object.values(jira.projects);

  // Completed times
  const completedTimes = jira.tickets
    .flatMap((t) => t.completedCycles)
    .map((cycle) => cycle.ticketDuration?.timeStandard)
    .filter(Boolean);

  // Placeholder / logic for ratings
  const ratingsByProject = jira.tickets.reduce((acc, ticket) => {
    const project = ticket.project?.name || "Unknown";
    const duration =
      ticket.completedCycles?.[0]?.ticketDuration?.timeMillis ?? 0;
      
    if (!acc[project]) acc[project] = { total: 0, count: 0 };
    acc[project].total += duration;
    acc[project].count += 1;
    return acc;

  }, {} as Record<string, { total: number; count: number }>);

  // Ratings
  const ratingsSummary = Object.entries(ratingsByProject).map(([key, val]) => ({
    project: key,
    averageMillis: val.count ? Math.round(val.total / val.count) : 0,
    totalMillis: val.total,
    count: val.count,
  }));

  // --- ASANA Section ---
  const asana = data.asana;

  // Totals and Lists
  const totalProjects = asana.totalProjects;
  const totalTeams = asana.totalTeams;

  // Projects
  const projectsByName = asana.projects.reduce((acc, p) => {
    const name = p.name;
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Teams
  const teamNames = asana.teams
    .filter((t) => t.resource_type === "team")
    .map((t) => t.name);

  // Teams Meta
  const teamMetadata = Object.entries(asana.teamProjectList || {}).map(
    ([teamId, meta]) => ({
      teamId,
      teamName: meta.teamName,
      projectCount: meta.projectCount,
      lastUpdated: meta.lastUpdated,
      lastUpdatedFormatted: meta.lastUpdatedFormatted,
    })
  );
  
  // Updates
  const timestamp = data.timestamp;


  // Data passed to the us
  return {
    jira: {
      totalActiveTickets,
      ticketCounts,
      projectList,
      completedTimes,
      ratingsSummary,
    },
    asana: {
      totalProjects,
      totalTeams,
      projectsByName,
      teamNames,
      teamMetadata,
      lastUpdated: asana.lastUpdated,
      lastUpdatedFormatted: asana.lastUpdatedFormatted,
    },
    timestamp,
  };
}