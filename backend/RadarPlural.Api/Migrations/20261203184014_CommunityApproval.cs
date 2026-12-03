using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace RadarPlural.Api.Migrations
{
    /// <inheritdoc />
    public partial class CommunityApproval : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ModerationReason",
                table: "Posts",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ModerationStatus",
                table: "Posts",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "pending");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ReviewedAt",
                table: "Posts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ReviewedBy",
                table: "Posts",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Posts_ModerationStatus_CreatedAt",
                table: "Posts",
                columns: new[] { "ModerationStatus", "CreatedAt" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_Posts_ModerationStatus",
                table: "Posts",
                sql: "\"ModerationStatus\" IN ('pending', 'approved', 'rejected')");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Posts_RejectionReason",
                table: "Posts",
                sql: "\"ModerationStatus\" <> 'rejected' OR (\"ModerationReason\" IS NOT NULL AND length(trim(\"ModerationReason\")) BETWEEN 5 AND 1000)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Posts_ModerationStatus_CreatedAt",
                table: "Posts");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Posts_ModerationStatus",
                table: "Posts");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Posts_RejectionReason",
                table: "Posts");

            migrationBuilder.DropColumn(
                name: "ModerationReason",
                table: "Posts");

            migrationBuilder.DropColumn(
                name: "ModerationStatus",
                table: "Posts");

            migrationBuilder.DropColumn(
                name: "ReviewedAt",
                table: "Posts");

            migrationBuilder.DropColumn(
                name: "ReviewedBy",
                table: "Posts");
        }
    }
}
