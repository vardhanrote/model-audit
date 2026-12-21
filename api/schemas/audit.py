from pydantic import BaseModel, Field
from typing import Optional


class AnalysisModules(BaseModel):
    integrity: bool = True
    static: bool = True
    activation: bool = True
    behavioral: bool = True
    triggers: bool = True


class AuditConfiguration(BaseModel):
    generate_html: bool = True
    generate_json: bool = True
    include_explainability: bool = True
    run_supplementary_experiments: bool = False


class AuditValidationRequest(BaseModel):
    base_path: str
    candidate_path: str
    modules: AnalysisModules = Field(
        default_factory=AnalysisModules
    )


class AuditCreateRequest(BaseModel):
    audit_name: str = Field(
        default="ModelAudit Assessment",
        min_length=1,
        max_length=100,
    )

    base_path: str
    candidate_path: str

    modules: AnalysisModules = Field(
        default_factory=AnalysisModules
    )

    configuration: AuditConfiguration = Field(
        default_factory=AuditConfiguration
    )


class AuditProgressResponse(BaseModel):
    audit_id: str
    audit_name: str
    status: str
    stage: str
    progress: int
    message: str
    created_at: str


class LoginRequest(BaseModel):
    password: str = Field(
        default="",
        max_length=1024,
    )
