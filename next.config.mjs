/** @type {import('next').NextConfig} */
const config = {
  outputFileTracingIncludes: {
    "/api/admin/activities/starter": ["./content/starter-activities/media/**/*"],
  },
};

export default config;
