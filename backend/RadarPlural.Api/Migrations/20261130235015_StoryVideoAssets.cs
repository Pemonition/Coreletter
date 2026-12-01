using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace RadarPlural.Api.Migrations
{
    /// <inheritdoc />
    public partial class StoryVideoAssets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "StoryVideoAssets",
                columns: table => new
                {
                    StoryId = table.Column<Guid>(type: "uuid", nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    AssetUrl = table.Column<string>(type: "character varying(2048)", maxLength: 2048, nullable: true),
                    ContentType = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    Content = table.Column<byte[]>(type: "bytea", nullable: true),
                    DurationSeconds = table.Column<int>(type: "integer", nullable: true),
                    Transcript = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    GeneratedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StoryVideoAssets", x => x.StoryId);
                    table.CheckConstraint("CK_StoryVideoAssets_ContentSize", "\"Content\" IS NULL OR octet_length(\"Content\") <= 3145728");
                    table.CheckConstraint("CK_StoryVideoAssets_Duration", "\"DurationSeconds\" IS NULL OR \"DurationSeconds\" > 0");
                    table.CheckConstraint("CK_StoryVideoAssets_ReadyContent", "\"Status\" <> 'ready' OR \"Content\" IS NOT NULL");
                    table.CheckConstraint("CK_StoryVideoAssets_ReadyUrl", "\"Status\" <> 'ready' OR \"AssetUrl\" IS NOT NULL");
                    table.CheckConstraint("CK_StoryVideoAssets_Status", "\"Status\" IN ('queued', 'processing', 'ready', 'failed')");
                    table.ForeignKey(
                        name: "FK_StoryVideoAssets_Stories_StoryId",
                        column: x => x.StoryId,
                        principalTable: "Stories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "StoryVideoAssets");
        }
    }
}
