export default defineEventHandler((event) => ({
  setupDone: isSetupDone(),
  teacher: isTeacher(event),
  teacherName: teacherName(),
  siteIconUrl: siteIconUrl(),
}))
