-- CreateEnum
CREATE TYPE "PortfolioBundler" AS ENUM ('TURBOPACK', 'VITE', 'WEBPACK');

-- CreateEnum
CREATE TYPE "PortfolioFramework" AS ENUM ('NEXT', 'REACT', 'TANSTACK_START');

-- CreateEnum
CREATE TYPE "PortfolioUserInterface" AS ENUM ('MATERIAL_UI', 'SHADCN', 'STYLED_COMPONENTS', 'TAILWIND_CSS');

-- CreateEnum
CREATE TYPE "PortfolioStateManagement" AS ENUM ('CONTEXT', 'JOTAI', 'NONE', 'ZUSTAND');

-- CreateTable
CREATE TABLE "portfolio_project" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortDescriptionFr" TEXT NOT NULL,
    "shortDescriptionEn" TEXT NOT NULL,
    "descriptionFr" TEXT NOT NULL,
    "descriptionEn" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,
    "illustrationAlt" TEXT NOT NULL,
    "deployedOn" DATE NOT NULL,
    "githubUrl" TEXT,
    "websiteUrl" TEXT,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "bundler" "PortfolioBundler" NOT NULL,
    "framework" "PortfolioFramework" NOT NULL,
    "userInterface" "PortfolioUserInterface" NOT NULL,
    "stateManagement" "PortfolioStateManagement" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "portfolio_project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "portfolio_image" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portfolio_image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "portfolio_experience" (
    "id" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "startedOn" DATE NOT NULL,
    "endedOn" DATE,
    "contentFr" JSONB NOT NULL,
    "contentEn" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "portfolio_experience_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "portfolio_project_slug_key" ON "portfolio_project"("slug");

-- CreateIndex
CREATE INDEX "portfolio_project_imageId_idx" ON "portfolio_project"("imageId");

-- CreateIndex
CREATE UNIQUE INDEX "portfolio_image_fileName_key" ON "portfolio_image"("fileName");

-- AddForeignKey
ALTER TABLE "portfolio_project" ADD CONSTRAINT "portfolio_project_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "portfolio_image"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

