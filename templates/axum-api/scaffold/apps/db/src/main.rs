use anyhow::Context;
use clap::{Parser, Subcommand};
use db::{Migrator, MigratorTrait};
use sea_orm_migration::sea_orm::Database;
use tracing_subscriber::EnvFilter;

#[derive(Parser)]
#[command(name = "db", about = "Database migration runner")]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// Apply all pending migrations
    Migrate,
    /// Show migration status
    Status,
    /// Roll back the last migration
    Rollback,
    /// Drop every table, then apply all migrations
    Reset,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();

    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let cli = Cli::parse();

    let database_url =
        std::env::var("DATABASE_URL").context("DATABASE_URL must be set (or use .env)")?;
    let connection = Database::connect(&database_url).await?;

    match cli.command {
        Command::Migrate => Migrator::up(&connection, None).await?,
        Command::Status => Migrator::status(&connection).await?,
        Command::Rollback => Migrator::down(&connection, Some(1)).await?,
        Command::Reset => Migrator::fresh(&connection).await?,
    }

    Ok(())
}
