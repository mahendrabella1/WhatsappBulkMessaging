const { parse } = require("csv-parse");
const { Readable } = require("stream");

const parseCSV = (buffer) => {
  return new Promise((resolve, reject) => {
    const results = [];

    const stream = Readable.from(buffer.toString());

    stream
      .pipe(
        parse({
          columns: true,
          skip_empty_lines: true,
          trim: true,
        })
      )
      .on("data", (row) => {
        // Normalize column names (case-insensitive)
        const normalized = {};
        Object.keys(row).forEach((key) => {
          normalized[key.toLowerCase()] = row[key];
        });

        const name = normalized["name"] || normalized["fullname"] || "Unknown";
        const phone =
          normalized["phone"] ||
          normalized["mobile"] ||
          normalized["number"] ||
          normalized["phonenumber"] ||
          "";

        if (phone) {
          // Clean phone number: remove spaces, dashes, +
          let cleanPhone = phone.replace(/[\s\-\+]/g, "");

          // Handle scientific notation (common Excel CSV export issue)
          if (cleanPhone.includes("e") || cleanPhone.includes("E")) {
            const num = Number(cleanPhone);
            if (!isNaN(num)) {
              cleanPhone = String(num);
            }
          }

          results.push({ name: name.trim(), phone: cleanPhone });
        }
      })
      .on("end", () => resolve(results))
      .on("error", (err) => reject(err));
  });
};

module.exports = { parseCSV };
